import { HttpException, HttpStatus, Injectable, Logger, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Repository } from 'typeorm';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { evaluarAgua } from '../cliente/evaluar-agua';
import { tieneTanque } from '../domicilios/tanques-domicilio';
import { CorreoService } from './correo.service';
import { Notificacion } from './entities/notificacion.entity';
import { PreferenciaNotificacion } from './entities/preferencia-notificacion.entity';
import { decidirAviso, decidirAvisoNivel, EstadoNivel } from './reglas';
import { plantillaAviso, plantillaNivel } from './plantillas';
import { ConfiguracionService } from '../configuracion/configuracion.service';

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
    @Optional() private configuracion?: ConfiguracionService,
  ) {}

  /** Se llama despues de guardar una medicion: avisa solo si el estado del agua cambio */
  async avisarNuevaMedicion(previa: CalidadAgua | null, nueva: CalidadAgua): Promise<void> {
    const ahora = evaluarAgua(nueva, Infinity);
    const antes = previa ? evaluarAgua(previa, Infinity).veredicto : null;
    const tipo = decidirAviso(antes, ahora.veredicto);
    if (!tipo) return;

    const tanque = await this.tanqueRepo.findOne({ where: { id: nueva.tanqueId } });
    if (!tanque) return;

    // Solo las casas que tienen este tanque asignado
    const domicilios = (await this.domicilioRepo
      .createQueryBuilder('d')
      .where('d.usuarioId IS NOT NULL')
      .andWhere('d.tanqueAsignado IS NOT NULL')
      .getMany()).filter((d) => tieneTanque(d.tanqueAsignado, tanque.nombre));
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
        nivel: Math.round(tanque.nivelActual),
      });
      await this.enviarYRegistrar(u, tipo, mensaje, tanque.nombre);
    }
  }

  /**
   * Quien recibe el aviso: la reserva (tanque principal) avisa a todos los clientes
   * con domicilio en su zona; un tanque domiciliario, solo a quien lo tiene asignado.
   */
  private async destinatarios(tanque: Tanque): Promise<Usuario[]> {
    const qb = this.domicilioRepo.createQueryBuilder('d').where('d.usuarioId IS NOT NULL');
    if (tanque.tipo === TipoTanque.PRINCIPAL) {
      qb.andWhere('d.zona = :zona', { zona: tanque.zona });
    } else {
      qb.andWhere('d.tanqueAsignado IS NOT NULL');
    }
    let domicilios = await qb.getMany();
    if (tanque.tipo !== TipoTanque.PRINCIPAL) {
      domicilios = domicilios.filter((d) => tieneTanque(d.tanqueAsignado, tanque.nombre));
    }
    const ids = [...new Set(domicilios.map((d) => d.usuarioId))];
    if (ids.length === 0) return [];
    const apagados = new Set(
      (await this.prefRepo.find({ where: { usuarioId: In(ids), correo: false } })).map((p) => p.usuarioId));
    const usuarios = await this.usuarioRepo.find({
      where: { id: In(ids), activo: true, rol: RolUsuario.USUARIO },
    });
    return usuarios.filter((u) => !apagados.has(u.id));
  }

  /** Aviso sencillo (solicitud recibida, cuenta aprobada, etc.). Respeta la preferencia de correo. */
  async enviarAviso(usuario: Usuario, tipo: string, asunto: string, lineas: string[]): Promise<void> {
    const pref = await this.prefRepo.findOne({ where: { usuarioId: usuario.id } });
    if (pref && !pref.correo) return;
    const esc = (t: string) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
    const texto = [`Hola ${usuario.nombre},`, '', ...lineas, '', 'AquaMonitor'].join('\n');
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222"><p>Hola ${esc(usuario.nombre)},</p>` +
      lineas.map((l) => `<p>${esc(l)}</p>`).join('') + `<p style="color:#888;font-size:12px">AquaMonitor</p></div>`;
    await this.enviarYRegistrar(usuario, tipo, { asunto, texto, html }, null);
  }

  /**
   * Se llama cuando cambia el nivel de un tanque (alta, edicion o lectura del sensor).
   * `antes` es el estado previo del nivel, o null si el tanque es nuevo / recien asignado.
   */
  async avisarNivel(tanque: Tanque, antes: EstadoNivel | null): Promise<void> {
    const tipo = decidirAvisoNivel(antes, tanque.estado as EstadoNivel);
    if (!tipo) return;
    for (const u of await this.destinatarios(tanque)) {
      const mensaje = plantillaNivel(tipo, {
        nombre: u.nombre, tanque: tanque.nombre, zona: tanque.zona, nivel: Math.round(tanque.nivelActual),
        reserva: tanque.tipo === TipoTanque.PRINCIPAL,
      });
      await this.enviarYRegistrar(u, tipo, mensaje, tanque.nombre);
    }
  }

  /**
   * El operador envio personal tecnico por una alerta: se avisa a los clientes afectados
   * (reserva -> todos los de la zona; tanque domiciliario -> su dueno). Devuelve a cuantos se aviso.
   */
  async avisarAtencion(nombreTanque: string, motivo: string, dias: number, contacto: string): Promise<number> {
    const tanque = await this.tanqueRepo.findOne({ where: { nombre: nombreTanque } });
    if (!tanque) return 0;
    const usuarios = await this.destinatarios(tanque);
    const lineas = [
      `Detectamos un problema con ${motivo} (${tanque.nombre}, zona ${tanque.zona}).`,
      `Personal tecnico de AquaMonitor se acercara a revisar y reparar en un plazo de hasta ${dias} dia${dias === 1 ? '' : 's'}.`,
      contacto
        ? `Si pasado ese plazo nadie se presento, comunicate con: ${contacto}`
        : 'Si pasado ese plazo nadie se presento, comunicate con la administracion del servicio.',
    ];
    for (const u of usuarios) {
      await this.enviarAviso(u, 'atencion', 'AquaMonitor: personal tecnico ira a revisar tu servicio', lineas);
    }
    return usuarios.length;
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
    // Interruptor general (Configuracion > Notificaciones activas). El correo
    // de prueba que pide el propio cliente siempre se envia.
    if (tipo !== 'prueba' && this.configuracion && !(await this.configuracion.activo('notificaciones_activas', true))) {
      this.logger.log(`Notificaciones desactivadas: no se envia "${mensaje.asunto}"`);
      return;
    }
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
