import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio, EstadoDomicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { evaluarAgua, veredictoGeneral } from './evaluar-agua';
import { GuardarDomicilioDto } from './dto/guardar-domicilio.dto';

@Injectable()
export class ClienteService {

  constructor(
    @InjectRepository(Usuario) private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio) private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Tanque) private tanqueRepo: Repository<Tanque>,
    @InjectRepository(CalidadAgua) private calidadRepo: Repository<CalidadAgua>,
    private configService: ConfigService,
  ) {}

  private buscarDomicilio(usuarioId: number) {
    return this.domicilioRepo.findOne({ where: { usuarioId }, order: { id: 'DESC' } });
  }

  /** Todo lo que el cliente puede ver: solo su domicilio y los tanques que lo abastecen */
  async resumen(usuarioId: number) {
    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    const domicilio = await this.buscarDomicilio(usuarioId);
    const zona = domicilio?.zona || usuario.zona || null;
    const vigenciaDias = Number(this.configService.get('CALIDAD_VIGENCIA_DIAS') || 7);

    // Tanques principales de su zona y, si tiene, el tanque asignado a su domicilio.
    // Los tanques domiciliarios de otras casas no se muestran.
    const activos = await this.tanqueRepo.find({ where: { activo: true } });
    const visibles = activos.filter((t) =>
      (t.tipo === TipoTanque.PRINCIPAL && t.zona === zona) ||
      (!!domicilio?.tanqueAsignado && t.nombre === domicilio.tanqueAsignado));

    const tanques = await Promise.all(visibles.map(async (t) => {
      const medicion = await this.calidadRepo.findOne({ where: { tanqueId: t.id }, order: { id: 'DESC' } });
      return {
        id: t.id,
        nombre: t.nombre,
        tipo: t.tipo,
        zona: t.zona,
        direccion: t.direccion,
        nivelActual: t.nivelActual,
        capacidad: t.capacidad,
        asignado: t.nombre === domicilio?.tanqueAsignado,
        distanciaKm: this.distanciaKm(domicilio, t),
        agua: evaluarAgua(medicion, vigenciaDias),
      };
    }));
    tanques.sort((a, b) =>
      Number(b.asignado) - Number(a.asignado) || (a.distanciaKm ?? 1e9) - (b.distanciaKm ?? 1e9));

    // El estado del agua sale del tanque asignado si ya tiene mediciones; si no, de los de su zona
    const asignado = tanques.find((t) => t.asignado && t.agua.fechaMedicion);
    const fuente = asignado ? [asignado] : tanques.filter((t) => t.tipo === TipoTanque.PRINCIPAL);

    return {
      usuario: { nombre: usuario.nombre, apellido: usuario.apellido, telefono: usuario.telefono },
      zona,
      domicilio: domicilio && {
        direccion: domicilio.direccion,
        zona: domicilio.zona,
        latitud: domicilio.latitud,
        longitud: domicilio.longitud,
        estado: domicilio.estado,
        tanqueAsignado: domicilio.tanqueAsignado,
      },
      agua: {
        veredicto: veredictoGeneral(fuente.map((t) => t.agua)),
        fuentes: fuente.map((t) => ({ nombre: t.nombre, ...t.agua })),
      },
      tanques,
    };
  }

  async guardarDomicilio(usuarioId: number, dto: GuardarDomicilioDto) {
    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    const existente = await this.buscarDomicilio(usuarioId);
    const domicilio = existente ?? this.domicilioRepo.create({
      usuarioId,
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      ci: usuario.ci,
      email: usuario.email,
      estado: EstadoDomicilio.PENDIENTE,
    });

    // Si se muda de zona, el tanque instalado ya no corresponde
    if (existente && existente.zona !== dto.zona) {
      domicilio.tanqueAsignado = null as any;
      domicilio.fechaInstalacion = null as any;
      domicilio.estado = EstadoDomicilio.PENDIENTE;
    }

    Object.assign(domicilio, dto, { telefono: dto.telefono ?? usuario.telefono });
    await this.domicilioRepo.save(domicilio);

    usuario.zona = dto.zona;
    if (dto.telefono !== undefined) usuario.telefono = dto.telefono;
    await this.usuarioRepo.save(usuario);

    return this.resumen(usuarioId);
  }

  private distanciaKm(domicilio: Domicilio | null, tanque: Tanque): number | null {
    const a = domicilio;
    if (a?.latitud == null || a.longitud == null || tanque.latitud == null || tanque.longitud == null) return null;
    const rad = (g: number) => (g * Math.PI) / 180;
    const h = Math.sin(rad(tanque.latitud - a.latitud) / 2) ** 2 +
      Math.cos(rad(a.latitud)) * Math.cos(rad(tanque.latitud)) * Math.sin(rad(tanque.longitud - a.longitud) / 2) ** 2;
    return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 100) / 100;
  }
}
