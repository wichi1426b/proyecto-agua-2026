import {
  Injectable, NotFoundException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Tanque, EstadoTanque, TipoTanque
} from './entities/tanque.entity';
import { CrearTanqueDto } from './dto/crear-tanque.dto';
import { ActualizarTanqueDto } from './dto/actualizar-tanque.dto';
import { LecturaTanqueDto } from './dto/lectura-tanque.dto';

@Injectable()
export class TanquesService {

  constructor(
    @InjectRepository(Tanque)
    private tanqueRepo: Repository<Tanque>,
  ) {}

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
    const tanque = this.tanqueRepo.create({
      ...dto,
      estado: dto.estado || this.calcularEstado(dto.nivelActual || 0),
    });
    return this.tanqueRepo.save(tanque);
  }

  async update(id: number, dto: ActualizarTanqueDto): Promise<Tanque> {
    const tanque = await this.findOne(id);

    if (dto.nivelActual !== undefined) {
      dto['estado'] = this.calcularEstado(dto.nivelActual);
    }

    Object.assign(tanque, dto);
    return this.tanqueRepo.save(tanque);
  }

  async actualizarLectura(
    id: number,
    dto: LecturaTanqueDto
  ): Promise<Tanque> {
    const tanque = await this.findOne(id);

    // TODO: este metodo sera llamado por el modulo IoT
    // cuando el sensor Arduino envia datos via MQTT
    tanque.nivelActual = dto.nivelActual;
    tanque.estado = this.calcularEstado(dto.nivelActual);
    tanque.ultimaLectura = new Date();

    if (dto.ph !== undefined) {
      tanque.ph = dto.ph;
    }

    return this.tanqueRepo.save(tanque);
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const tanque = await this.findOne(id);
    await this.tanqueRepo.remove(tanque);
    return { mensaje: 'Tanque eliminado correctamente' };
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

  // ISO 24512:2007 — niveles operativos
  // optimo >= 50%, minimo 25-49%, critico < 25%
  private calcularEstado(nivel: number): EstadoTanque {
    if (nivel >= 50) return EstadoTanque.OPTIMO;
    if (nivel >= 25) return EstadoTanque.MINIMO;
    return EstadoTanque.CRITICO;
  }
}