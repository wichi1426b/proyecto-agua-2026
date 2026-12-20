import {
  Injectable, NotFoundException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Domicilio, EstadoDomicilio
} from './entities/domicilio.entity';
import { CrearDomicilioDto } from './dto/crear-domicilio.dto';
import { ActualizarDomicilioDto } from './dto/actualizar-domicilio.dto';

@Injectable()
export class DomiciliosService {

  constructor(
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
  ) {}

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
    const domicilio = this.domicilioRepo.create({
      ...dto,
      estado: dto.estado || EstadoDomicilio.PENDIENTE,
    });
    return this.domicilioRepo.save(domicilio);
  }

  async update(
    id: number,
    dto: ActualizarDomicilioDto
  ): Promise<Domicilio> {
    const domicilio = await this.findOne(id);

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
    domicilio.estado = EstadoDomicilio.INSTALADO;
    domicilio.fechaInstalacion = new Date();
    domicilio.tanqueAsignado = tanqueAsignado;
    return this.domicilioRepo.save(domicilio);
  }

  async activar(id: number): Promise<Domicilio> {
    // TODO: se activa cuando el sensor Arduino
    // empieza a enviar datos via MQTT
    const domicilio = await this.findOne(id);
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