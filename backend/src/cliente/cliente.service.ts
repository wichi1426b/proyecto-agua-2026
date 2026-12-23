import { tieneTanque } from '../domicilios/tanques-domicilio';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio, EstadoDomicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { evaluarAgua, veredictoGeneral } from './evaluar-agua';
import { GuardarDomicilioDto } from './dto/guardar-domicilio.dto';
import { AlertasService } from '../alertas/alertas.service';
import { CategoriaAlerta, TipoAlerta } from '../alertas/entities/alerta.entity';
import { TipoTanque } from '../tanques/entities/tanque.entity';
import { Fuga } from '../red/entities/fuga.entity';
import { Zona } from '../zonas/entities/zona.entity';
import { ReportarFugaDto } from './dto/reportar-fuga.dto';

@Injectable()
export class ClienteService {

  constructor(
    @InjectRepository(Usuario) private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio) private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Tanque) private tanqueRepo: Repository<Tanque>,
    @InjectRepository(CalidadAgua) private calidadRepo: Repository<CalidadAgua>,
    @InjectRepository(Fuga) private fugaRepo: Repository<Fuga>,
    @InjectRepository(Zona) private zonaRepo: Repository<Zona>,
    private configService: ConfigService,
    private alertas: AlertasService,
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

    // Solo el tanque que el administrador asigno a su domicilio. Sin asignacion
    // no se muestra ningun tanque (ni por zona ni de otras casas).
    const activos = await this.tanqueRepo.find({ where: { activo: true } });
    const visibles = activos.filter((t) =>
      tieneTanque(domicilio?.tanqueAsignado, t.nombre));

    const tanques = await Promise.all(visibles.map(async (t) => {
      const medicion = await this.calidadRepo.findOne({ where: { tanqueId: t.id }, order: { id: 'DESC' } });
      return {
        id: t.id,
        nombre: t.nombre,
        tipo: t.tipo,
        zona: t.zona,
        direccion: t.direccion,
        nivelActual: t.nivelActual,
        estadoNivel: t.estado,
        capacidad: t.capacidad,
        asignado: tieneTanque(domicilio?.tanqueAsignado, t.nombre),
        distanciaKm: this.distanciaKm(domicilio, t),
        agua: evaluarAgua(medicion, vigenciaDias),
      };
    }));
    tanques.sort((a, b) =>
      Number(b.asignado) - Number(a.asignado) || (a.distanciaKm ?? 1e9) - (b.distanciaKm ?? 1e9));

    // El estado del agua sale solo de su tanque asignado (sin tanque: sin datos)
    const fuente = tanques.filter((t) => t.asignado);

    // En que etapa del servicio esta el cliente
    const estadoCuenta = usuario.pendienteAprobacion
      ? 'pendiente_aprobacion'
      : (!domicilio?.tanqueAsignado ? 'sin_instalacion' : 'operativa');

    // Reservas (lagunas / tanques principales) de su zona: informativo
    const reservas = domicilio ? activos
      .filter((t) => t.tipo === TipoTanque.PRINCIPAL && t.zona === domicilio.zona)
      .map((t) => ({ id: t.id, nombre: t.nombre, nivelActual: t.nivelActual, estadoNivel: t.estado })) : [];

    // Solo la zona del cliente (nunca las demas): su circulo y si su vivienda cae dentro
    const zonaCliente = zona ? await this.zonaRepo.findOne({ where: { nombre: zona } }) : null;
    let zonaInfo: any = null;
    if (zonaCliente) {
      const km = domicilio ? this.distanciaKm(domicilio, zonaCliente as any) : null;
      zonaInfo = {
        nombre: zonaCliente.nombre,
        latitud: zonaCliente.latitud,
        longitud: zonaCliente.longitud,
        radioMetros: zonaCliente.radioMetros || 800,
        dentro: km == null ? null : km * 1000 <= (zonaCliente.radioMetros || 800),
        distanciaMetros: km == null ? null : Math.round(km * 1000),
      };
    }
    // Nombres de zonas para el formulario de domicilio del cliente
    const zonasLista = (await this.zonaRepo.find({ order: { nombre: 'ASC' } })).map((z) => z.nombre);

    return {
      estadoCuenta,
      zonaInfo,
      zonasLista,
      reservas,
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

    // Si cambia de direccion o de zona, el tanque instalado ya no corresponde
    const seMudo = !!existente && (existente.zona !== dto.zona || existente.direccion !== dto.direccion);
    if (seMudo) {
      this.alertas.avisarPersonal({
        tipo: TipoAlerta.INFO,
        categoria: CategoriaAlerta.SOLICITUD,
        mensaje: `Cambio de domicilio: ${usuario.nombre} ${usuario.apellido}`,
        detalle: `Nuevo: ${dto.direccion} (${dto.zona}). Antes: ${existente!.direccion} (${existente!.zona}). Requiere nueva instalacion.`,
        zona: dto.zona,
      });
    }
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

  /** El cliente avisa de una fuga en su domicilio: queda para el personal con una orden de trabajo */
  async reportarFuga(usuarioId: number, dto: ReportarFugaDto) {
    const usuario = await this.usuarioRepo.findOne({ where: { id: usuarioId } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    const domicilio = await this.buscarDomicilio(usuarioId);
    if (!domicilio) {
      throw new BadRequestException('Registra primero tu domicilio para poder reportar una fuga.');
    }
    const fuga = await this.fugaRepo.save(this.fugaRepo.create({
      sector: `Domicilio de ${usuario.nombre} ${usuario.apellido}`.slice(0, 100),
      zona: domicilio.zona,
      ubicacion: domicilio.direccion.slice(0, 200),
      severidad: (dto.severidad || 'leve') as any,
      descripcion: dto.descripcion,
      reportadoPor: `${usuario.nombre} ${usuario.apellido}`.slice(0, 100),
      latitud: domicilio.latitud,
      longitud: domicilio.longitud,
    }));
    this.alertas.avisarPersonal({
      tipo: dto.severidad === 'grave' ? TipoAlerta.CRITICO : TipoAlerta.WARNING,
      categoria: CategoriaAlerta.FUGA,
      mensaje: `Fuga reportada por ${usuario.nombre} ${usuario.apellido}`,
      detalle: `${domicilio.direccion} (${domicilio.zona}): ${dto.descripcion}`,
      zona: domicilio.zona,
    });
    return { mensaje: 'Recibimos tu reporte. El personal tecnico ira a tu domicilio.', id: fuga.id };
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
