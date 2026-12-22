import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { evaluarAgua } from '../cliente/evaluar-agua';
import { CorreoService } from './correo.service';
import { Notificacion } from './entities/notificacion.entity';
import { PreferenciaNotificacion } from './entities/preferencia-notificacion.entity';
import { decidirAviso } from './reglas';
import { plantillaAviso } from './plantillas';

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    @InjectRepository(Usuario) private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio) private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Tanque) private tanqueRepo: Repository<Tanque>,
    @InjectRepository(Notificacion) private notificacionRepo: Repository<Notificacion>,
    @InjectRepository(PreferenciaNotificacion) private prefRepo: Repository<PreferenciaNotificacion>,
    private correo: CorreoService,
  ) {}

  /** Se llama despues de guardar una medicion: avisa solo si el estado del agua cambio */
  async avisarNuevaMedicion(previa: CalidadAgua | null, nueva: CalidadAgua): Promise<void> {
    const ahora = evaluarAgua(nueva, Infinity);
    const antes = previa ? evaluarAgua(previa, Infinity).veredicto : null;
    const tipo = decidirAviso(antes, ahora.veredicto);
    if (!tipo) return;

    const tanque = await this.tanqueRepo.findOne({ where: { id: nueva.tanqueId } });
    if (!tanque) return;

    // Casas de la zona (si es un tanque principal) y casas con este tanque asignado
    const domicilios = await this.domicilioRepo
      .createQueryBuilder('d')
      .where('d.usuarioId IS NOT NULL')
      .andWhere('((:principal = 1 AND d.zona = :zona) OR d.tanqueAsignado = :nombre)', {
        principal: tanque.tipo === TipoTanque.PRINCIPAL ? 1 : 0,
        zona: tanque.zona,
        nombre: tanque.nombre,
      })
      .getMany();
    const ids = [...new Set(domicilios.map((d) => d.usuarioId))];
    if (ids.length === 0) return;

    const apagados = new Set(
      (await this.prefRepo.find({ where: { usuarioId: In(ids), correo: false } })).map((p) => p.usuarioId));
    const usuarios = await this.usuarioRepo.find({
      where: { id: In(ids), activo: true, rol: RolUsuario.USUARIO },
    });

    for (const u of usuarios.filter((x) => !apagados.has(x.id))) {
      const mensaje = plantillaAviso(tipo, {
        nombre: u.nombre,
        tanque: tanque.nombre,
        zona: tanque.zona,
        motivo: ahora.motivo,
        fechaMedicion: ahora.fechaMedicion ?? new Date(),
        parametros: ahora.parametros,
      });
      await this.enviarYRegistrar(u, tipo, mensaje, tanque.nombre);
    }
  }

  async obtener(usuarioId: number) {
    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId } });
    const pref = await this.prefRepo.findOne({ where: { usuarioId } });
    const historial = await this.notificacionRepo.find({
      where: { usuarioId }, order: { id: 'DESC' }, take: 20,
    });
    return {
      correo: pref ? pref.correo : true,
      email: usuario?.email,
      proveedor: this.correo.proveedor(),
      historial: historial.map((n) => ({
        id: n.id, tipo: n.tipo, asunto: n.asunto, estado: n.estado, tanque: n.tanque, fecha: n.fecha,
      })),
    };
  }

  async guardarPreferencias(usuarioId: number, correo: boolean) {
    await this.prefRepo.save(this.prefRepo.create({ usuarioId, correo }));
    return this.obtener(usuarioId);
  }

  async enviarPrueba(usuarioId: number) {
    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId } });
    if (!usuario) throw new HttpException('Usuario no encontrado', HttpStatus.NOT_FOUND);

    const reciente = await this.notificacionRepo.findOne({
      where: { usuarioId, tipo: 'prueba', fecha: MoreThan(new Date(Date.now() - 60_000)) },
    });
    if (reciente) {
      throw new HttpException('Espera un minuto antes de pedir otro correo de prueba.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const texto = `Hola ${usuario.nombre},\n\nEste es un correo de prueba de AquaMonitor. Si lo lees, los avisos sobre la calidad de tu agua llegaran a esta direccion.`;
    const html = `<p>Hola ${usuario.nombre.replace(/[<>&]/g, '')},</p><p>Este es un correo de prueba de <b>AquaMonitor</b>. Si lo lees, los avisos sobre la calidad de tu agua llegaran a esta direccion.</p>`;
    await this.enviarYRegistrar(usuario, 'prueba', { asunto: 'AquaMonitor: correo de prueba', texto, html }, null);
    return this.obtener(usuarioId);
  }

  private async enviarYRegistrar(
    usuario: Usuario, tipo: string,
    mensaje: { asunto: string; texto: string; html: string }, tanque: string | null,
  ): Promise<void> {
    const resultado = await this.correo.enviar({
      para: usuario.email, nombre: `${usuario.nombre} ${usuario.apellido}`, ...mensaje,
    });
    try {
      await this.notificacionRepo.save(this.notificacionRepo.create({
        usuarioId: usuario.id, canal: 'correo', tipo, asunto: mensaje.asunto,
        destino: usuario.email, estado: resultado.estado, detalle: resultado.detalle ?? null, tanque,
      }));
    } catch (error: any) {
      this.logger.error(`No se pudo registrar la notificacion: ${error?.message}`);
    }
  }
}
