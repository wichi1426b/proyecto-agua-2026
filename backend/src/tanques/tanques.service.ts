import {
  Injectable, NotFoundException, ConflictException, Logger
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AlertasService } from '../alertas/alertas.service';
import { CategoriaAlerta, TipoAlerta } from '../alertas/entities/alerta.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Dispositivo } from '../iot/entities/dispositivo.entity';
import {
  Domicilio, EstadoDomicilio
} from '../domicilios/entities/domicilio.entity';
import {
  Tanque, EstadoTanque, TipoTanque
} from './entities/tanque.entity';
import { CrearTanqueDto } from './dto/crear-tanque.dto';
import { ActualizarTanqueDto } from './dto/actualizar-tanque.dto';
import { LecturaTanqueDto } from './dto/lectura-tanque.dto';
import {
  tieneTanque, agregarTanque, quitarTanque, renombrarTanque
} from '../domicilios/tanques-domicilio';

@Injectable()
export class TanquesService {

  private readonly logger = new Logger(TanquesService.name);

  constructor(
    @InjectRepository(Tanque)
    private tanqueRepo: Repository<Tanque>,
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(CalidadAgua)
    private calidadRepo: Repository<CalidadAgua>,
    @InjectRepository(Lectura)
    private lecturaRepo: Repository<Lectura>,
    @InjectRepository(Dispositivo)
    private dispositivoRepo: Repository<Dispositivo>,
    private notificaciones: NotificacionesService,
    private alertas: AlertasService,
  ) {}

  /** El aviso nunca debe romper el guardado del tanque */
  private avisarNivel(tanque: Tanque, antes: EstadoTanque | null, alertarPersonal = true): void {
    this.notificaciones.avisarNivel(tanque, antes)
      .catch((e) => this.logger.error(`Aviso de nivel fallido: ${e?.message}`));

    // El personal tambien debe enterarse cuando un tanque baja (lo manual no
    // pasa por los sensores, que ya generan su propia alerta)
    if (alertarPersonal && tanque.estado !== antes && tanque.estado !== EstadoTanque.OPTIMO) {
      const critico = tanque.estado === EstadoTanque.CRITICO;
      this.alertas.avisarPersonal({
        tipo: critico ? TipoAlerta.CRITICO : TipoAlerta.WARNING,
        categoria: CategoriaAlerta.NIVEL,
        mensaje: `${critico ? 'Nivel critico' : 'Nivel minimo'} en ${tanque.nombre}`,
        detalle: `Nivel actual: ${Math.round(tanque.nivelActual)}% (${tanque.tipo === TipoTanque.PRINCIPAL ? 'reserva' : 'tanque domiciliario'})`,
        zona: tanque.zona, tanque: tanque.nombre,
      });
    }
  }

  async findAll(): Promise<Tanque[]> {
    return this.tanqueRepo.find({
      order: { fechaCreacion: 'DESC' }
    });
  }

  async findByTipo(tipo: TipoTanque): Promise<Tanque[]> {
    return this.tanqueRepo.find({
      where: { tipo },
      order: { nombre: 'ASC' }
    });
  }

  async findByZona(zona: string): Promise<Tanque[]> {
    return this.tanqueRepo.find({
      where: { zona },
      order: { nombre: 'ASC' }
    });
  }

  async findOne(id: number): Promise<Tanque> {
    const tanque = await this.tanqueRepo.findOne({ where: { id } });
    if (!tanque) {
      throw new NotFoundException(`Tanque #${id} no encontrado`);
    }
    return tanque;
  }

  async create(dto: CrearTanqueDto): Promise<Tanque> {
    const { domicilioId, ...datos } = dto;
    await this.verificarNombreLibre(datos.nombre);
    if (domicilioId) await this.findDomicilio(domicilioId, datos.tipo, datos.zona);

    const tanque = await this.tanqueRepo.save(this.tanqueRepo.create({
      ...datos,
      estado: datos.estado || this.calcularEstado(datos.nivelActual || 0),
    }));
    if (domicilioId) await this.asignarDomicilio(tanque, domicilioId);
    this.avisarNivel(tanque, null);
    return tanque;
  }

  async update(id: number, dto: ActualizarTanqueDto): Promise<Tanque> {
    const tanque = await this.findOne(id);
    const { domicilioId, ...datos } = dto;
    const nombreAnterior = tanque.nombre;
    const estadoAntes = tanque.estado;
    const vinculoPrevio = await this.domicilioDeTanque(nombreAnterior);

    if (datos.nombre !== undefined && datos.nombre !== nombreAnterior) {
      await this.verificarNombreLibre(datos.nombre, id);
    }
    const tipoFinal = datos.tipo ?? tanque.tipo;
    if (domicilioId) await this.findDomicilio(domicilioId, tipoFinal, datos.zona ?? tanque.zona);

    if (datos.nivelActual !== undefined && datos.estado === undefined) {
      datos.estado = this.calcularEstado(datos.nivelActual);
    }

    Object.assign(tanque, datos);
    const guardado = await this.tanqueRepo.save(tanque);

    // El vinculo tanque-domicilio es por nombre: si se renombra el tanque
    // hay que arrastrar a los domicilios que ya lo tenian asignado.
    if (guardado.nombre !== nombreAnterior) {
      const dueno = await this.domicilioDeTanque(nombreAnterior);
      if (dueno) {
        dueno.tanqueAsignado = renombrarTanque(dueno.tanqueAsignado, nombreAnterior, guardado.nombre) as any;
        await this.domicilioRepo.save(dueno);
      }
    }
    if (domicilioId !== undefined) {
      if (domicilioId && guardado.tipo === TipoTanque.DOMICILIARIO) {
        await this.asignarDomicilio(guardado, domicilioId);
      } else {
        await this.liberarDomicilios(guardado.nombre);
      }
    }
    // Casa nueva asignada: se le informa el nivel actual si ya esta bajo.
    // Si no, solo cuando el nivel cambio de estado.
    const casaNueva = !!domicilioId && vinculoPrevio?.id !== domicilioId;
    this.avisarNivel(guardado, casaNueva ? null : estadoAntes);
    return guardado;
  }

  async actualizarLectura(
    id: number,
    dto: LecturaTanqueDto,
    alertarPersonal = false,
  ): Promise<Tanque> {
    const tanque = await this.findOne(id);
    const estadoAntes = tanque.estado;

    // TODO: este metodo sera llamado por el modulo IoT
    // cuando el sensor Arduino envia datos via MQTT
    tanque.nivelActual = dto.nivelActual;
    tanque.estado = this.calcularEstado(dto.nivelActual);
    tanque.ultimaLectura = new Date();

    if (dto.ph !== undefined) {
      tanque.ph = dto.ph;
    }

    const guardado = await this.tanqueRepo.save(tanque);
    this.avisarNivel(guardado, estadoAntes, alertarPersonal);
    return guardado;
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const tanque = await this.findOne(id);
    const id_ = tanque.id;
    await this.liberarDomicilios(tanque.nombre);
    // Lo que se midio en este tanque no tiene sentido sin el tanque
    const med = await this.calidadRepo.delete({ tanqueId: id_ });
    const lec = await this.lecturaRepo.delete({ tanqueId: id_ });
    await this.alertas.borrarPorTanque(tanque.nombre);
    // Los dispositivos no se borran: quedan sin tanque, fuera de linea
    await this.dispositivoRepo.update({ tanqueId: id_ },
      { tanqueId: null as any, tanque: '(tanque eliminado)', estado: 'offline' as any });
    await this.tanqueRepo.remove(tanque);
    return {
      mensaje: `Tanque eliminado. Se borraron ${med.affected ?? 0} mediciones de calidad y ` +
        `${lec.affected ?? 0} lecturas asociadas; los domicilios que lo usaban quedaron sin tanque.`
    };
  }

  async getResumen() {
    const tanques = await this.findAll();
    const total = tanques.length;
    const activos = tanques.filter(t => t.activo).length;
    const criticos = tanques.filter(t => t.estado === EstadoTanque.CRITICO).length;
    const nivelPromedio = total > 0
      ? Math.round(tanques.reduce((acc, t) => acc + t.nivelActual, 0) / total)
      : 0;

    return { total, activos, criticos, nivelPromedio };
  }


  private async verificarNombreLibre(nombre: string, exceptoId?: number) {
    const otro = await this.tanqueRepo.findOne({ where: { nombre } });
    if (otro && otro.id !== exceptoId) {
      throw new ConflictException(
        `Ya existe un tanque llamado "${nombre}". Usa un nombre distinto.`
      );
    }
  }

  private async findDomicilio(id: number, tipo: TipoTanque, zonaTanque: string): Promise<Domicilio> {
    if (tipo !== TipoTanque.DOMICILIARIO) {
      throw new ConflictException(
        'Solo un tanque domiciliario se puede asignar a un domicilio'
      );
    }
    const domicilio = await this.domicilioRepo.findOne({ where: { id } });
    if (!domicilio) {
      throw new NotFoundException(`Domicilio #${id} no encontrado`);
    }
    if (domicilio.zona !== zonaTanque) {
      throw new ConflictException(
        `El domicilio es de ${domicilio.zona} y el tanque de ${zonaTanque}: deben ser de la misma zona.`
      );
    }
    return domicilio;
  }

  private async domicilioDeTanque(nombre: string): Promise<Domicilio | null> {
    const con = await this.domicilioRepo.createQueryBuilder('d')
      .where('d.tanqueAsignado IS NOT NULL').getMany();
    return con.find((d) => tieneTanque(d.tanqueAsignado, nombre)) ?? null;
  }

  // Un tanque domiciliario abastece a un solo domicilio (que puede tener
  // varios tanques): se libera del anterior y se agrega al nuevo.
  private async asignarDomicilio(tanque: Tanque, domicilioId: number) {
    await this.liberarDomicilios(tanque.nombre, domicilioId);
    const domicilio = await this.domicilioRepo.findOneOrFail({
      where: { id: domicilioId }
    });
    domicilio.tanqueAsignado = agregarTanque(domicilio.tanqueAsignado, tanque.nombre) as any;
    if (domicilio.estado === EstadoDomicilio.PENDIENTE) {
      domicilio.estado = EstadoDomicilio.INSTALADO;
      domicilio.fechaInstalacion = new Date();
    }
    await this.domicilioRepo.save(domicilio);
  }

  private async liberarDomicilios(nombreTanque: string, exceptoId?: number) {
    const con = await this.domicilioRepo.createQueryBuilder('d')
      .where('d.tanqueAsignado IS NOT NULL').getMany();
    for (const d of con) {
      if (d.id === exceptoId || !tieneTanque(d.tanqueAsignado, nombreTanque)) continue;
      d.tanqueAsignado = quitarTanque(d.tanqueAsignado, nombreTanque) as any;
      await this.domicilioRepo.save(d);
    }
  }

  // ISO 24512:2007 — niveles operativos
  // optimo >= 50%, minimo 25-49%, critico < 25%
  private calcularEstado(nivel: number): EstadoTanque {
    if (nivel >= 50) return EstadoTanque.OPTIMO;
    if (nivel >= 25) return EstadoTanque.MINIMO;
    return EstadoTanque.CRITICO;
  }
}