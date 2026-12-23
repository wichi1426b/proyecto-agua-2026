import {
  Injectable, NotFoundException, ConflictException, BadRequestException, Optional
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Domicilio, EstadoDomicilio
} from './entities/domicilio.entity';
import { listaTanques, tieneTanque } from './tanques-domicilio';
import { TanquesService } from '../tanques/tanques.service';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { CrearDomicilioDto } from './dto/crear-domicilio.dto';
import { ActualizarDomicilioDto } from './dto/actualizar-domicilio.dto';

@Injectable()
export class DomiciliosService {

  constructor(
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Tanque)
    private tanqueRepo: Repository<Tanque>,
    @Optional() private tanquesService?: TanquesService,
  ) {}

  /** Cada tanque debe existir, ser de la misma zona y (si es domiciliario) estar libre */
  private async validarTanque(valor: string | null | undefined, zona: string, exceptoId?: number) {
    const nombres = listaTanques(valor);
    if (!nombres.length) return;
    const otros = (await this.domicilioRepo.createQueryBuilder('d')
      .where('d.tanqueAsignado IS NOT NULL').getMany())
      .filter((d) => d.id !== exceptoId);
    for (const nombre of nombres) {
      const tanque = await this.tanqueRepo.findOne({ where: { nombre } });
      if (!tanque) throw new NotFoundException(`El tanque "${nombre}" no existe`);
      if (tanque.zona !== zona) {
        throw new ConflictException(
          `El tanque "${nombre}" es de ${tanque.zona} y el domicilio es de ${zona}: deben ser de la misma zona.`
        );
      }
      if (tanque.tipo === TipoTanque.DOMICILIARIO) {
        const ocupado = otros.find((d) => tieneTanque(d.tanqueAsignado, nombre));
        if (ocupado) {
          throw new ConflictException(
            `El tanque "${nombre}" ya esta asignado a ${ocupado.nombre} ${ocupado.apellido}.`
          );
        }
      }
    }
  }

  async findAll(): Promise<Domicilio[]> {
    return this.domicilioRepo.find({
      order: { fechaRegistro: 'DESC' }
    });
  }

  async findByZona(zona: string): Promise<Domicilio[]> {
    return this.domicilioRepo.find({
      where: { zona },
      order: { nombre: 'ASC' }
    });
  }

  async findByEstado(estado: EstadoDomicilio): Promise<Domicilio[]> {
    return this.domicilioRepo.find({
      where: { estado },
      order: { fechaRegistro: 'DESC' }
    });
  }

  async findPendientes(): Promise<Domicilio[]> {
    return this.domicilioRepo.find({
      where: { estado: EstadoDomicilio.PENDIENTE },
      order: { fechaRegistro: 'ASC' }
    });
  }

  async findOne(id: number): Promise<Domicilio> {
    const domicilio = await this.domicilioRepo.findOne({ where: { id } });
    if (!domicilio) {
      throw new NotFoundException(`Domicilio #${id} no encontrado`);
    }
    return domicilio;
  }

  async findByUsuario(usuarioId: number): Promise<Domicilio[]> {
    return this.domicilioRepo.find({
      where: { usuarioId },
      order: { fechaRegistro: 'DESC' }
    });
  }

  async create(dto: CrearDomicilioDto): Promise<Domicilio> {
    const { cantidadTanques, ...datos } = dto;
    await this.validarTanque(datos.tanqueAsignado, datos.zona);
    const domicilio = this.domicilioRepo.create({
      ...datos,
      email: datos.email ?? '',
      estado: datos.estado || EstadoDomicilio.PENDIENTE,
    });
    const guardado = await this.domicilioRepo.save(domicilio);
    if (cantidadTanques) await this.agregarTanques(guardado.id, cantidadTanques);
    return this.findOne(guardado.id);
  }

  /**
   * Crea N tanques domiciliarios nuevos (misma zona) y los asigna a este domicilio.
   * Sirve para un hotel o edificio que tiene varios tanques.
   * Nivel inicial 75 % hasta que su sensor envie lecturas reales.
   */
  async agregarTanques(id: number, cantidad: number): Promise<Domicilio> {
    if (!this.tanquesService) throw new BadRequestException('Servicio de tanques no disponible');
    const domicilio = await this.findOne(id);
    const existentes = listaTanques(domicilio.tanqueAsignado).length;
    const base = `${domicilio.nombre} ${domicilio.apellido}`.trim();
    for (let k = 1; k <= cantidad; k++) {
      let n = existentes + k;
      let nombre = `${base} — Tanque ${n}`;
      while (await this.tanqueRepo.findOne({ where: { nombre } })) nombre = `${base} — Tanque ${++n}`;
      await this.tanquesService.create({
        nombre, tipo: TipoTanque.DOMICILIARIO, zona: domicilio.zona,
        direccion: domicilio.direccion, capacidad: 1100, nivelActual: 75,
        ph: 7, activo: true, domicilioId: id,
        latitud: domicilio.latitud, longitud: domicilio.longitud,
      } as any);
    }
    return this.findOne(id);
  }

  async update(
    id: number,
    dto: ActualizarDomicilioDto
  ): Promise<Domicilio> {
    const domicilio = await this.findOne(id);
    if (dto.tanqueAsignado !== undefined || dto.zona !== undefined) {
      await this.validarTanque(dto.tanqueAsignado ?? domicilio.tanqueAsignado, dto.zona ?? domicilio.zona, id);
    }

    // Reglas del ciclo de instalacion:
    //  pendiente -> instalado (dispositivo puesto y tanque asignado) -> activo
    const tanqueFinal = dto.tanqueAsignado !== undefined ? dto.tanqueAsignado : domicilio.tanqueAsignado;
    if (dto.estado === undefined && dto.tanqueAsignado) {
      // asignar un tanque a un domicilio pendiente = la instalacion se hizo
      if (domicilio.estado === EstadoDomicilio.PENDIENTE) dto.estado = EstadoDomicilio.INSTALADO;
    }
    if (dto.estado === undefined && dto.tanqueAsignado === '' &&
        [EstadoDomicilio.INSTALADO, EstadoDomicilio.ACTIVO].includes(domicilio.estado)) {
      dto.estado = EstadoDomicilio.PENDIENTE; // sin tanque vuelve a pendiente
    }
    if ((dto.estado === EstadoDomicilio.INSTALADO || dto.estado === EstadoDomicilio.ACTIVO) && !tanqueFinal) {
      throw new BadRequestException(
        'Para marcar el domicilio como instalado o activo primero asigna su tanque.');
    }

    // Si cambia a instalado, registrar fecha
    if (dto.estado === EstadoDomicilio.INSTALADO &&
        domicilio.estado !== EstadoDomicilio.INSTALADO) {
      domicilio.fechaInstalacion = new Date();
    }

    Object.assign(domicilio, dto);
    return this.domicilioRepo.save(domicilio);
  }

  async instalar(id: number, tanqueAsignado: string): Promise<Domicilio> {
    // TODO: este metodo sera llamado cuando el tecnico
    // instale el dispositivo Arduino en el domicilio
    const domicilio = await this.findOne(id);
    if (!tanqueAsignado) {
      throw new BadRequestException('Indica el tanque que se asigna a este domicilio.');
    }
    await this.validarTanque(tanqueAsignado, domicilio.zona, id);
    domicilio.estado = EstadoDomicilio.INSTALADO;
    domicilio.fechaInstalacion = new Date();
    domicilio.tanqueAsignado = tanqueAsignado;
    return this.domicilioRepo.save(domicilio);
  }

  async activar(id: number): Promise<Domicilio> {
    // TODO: se activa cuando el sensor Arduino
    // empieza a enviar datos via MQTT
    const domicilio = await this.findOne(id);
    if (!domicilio.tanqueAsignado) {
      throw new BadRequestException('No se puede activar: el domicilio no tiene tanque asignado.');
    }
    if (domicilio.estado === EstadoDomicilio.PENDIENTE) {
      throw new BadRequestException('Primero marca la instalacion como realizada.');
    }
    domicilio.estado = EstadoDomicilio.ACTIVO;
    return this.domicilioRepo.save(domicilio);
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const domicilio = await this.findOne(id);
    await this.domicilioRepo.remove(domicilio);
    return { mensaje: 'Domicilio eliminado correctamente' };
  }

  async getResumen() {
    const domicilios = await this.findAll();
    return {
      total: domicilios.length,
      activos: domicilios.filter(d => d.estado === EstadoDomicilio.ACTIVO).length,
      instalados: domicilios.filter(d => d.estado === EstadoDomicilio.INSTALADO).length,
      pendientes: domicilios.filter(d => d.estado === EstadoDomicilio.PENDIENTE).length,
      inactivos: domicilios.filter(d => d.estado === EstadoDomicilio.INACTIVO).length,
    };
  }
}