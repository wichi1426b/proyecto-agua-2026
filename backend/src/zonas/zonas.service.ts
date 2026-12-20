import {
  Injectable, NotFoundException, ConflictException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Zona, EstadoZona } from './entities/zona.entity';
import { CrearZonaDto } from './dto/crear-zona.dto';
import { ActualizarZonaDto } from './dto/actualizar-zona.dto';

@Injectable()
export class ZonasService {

  constructor(
    @InjectRepository(Zona)
    private zonaRepo: Repository<Zona>,
  ) {}

  async findAll(): Promise<Zona[]> {
    return this.zonaRepo.find({
      order: { nombre: 'ASC' }
    });
  }

  async findOne(id: number): Promise<Zona> {
    const zona = await this.zonaRepo.findOne({ where: { id } });
    if (!zona) {
      throw new NotFoundException(`Zona #${id} no encontrada`);
    }
    return zona;
  }

  async findByNombre(nombre: string): Promise<Zona> {
    const zona = await this.zonaRepo.findOne({ where: { nombre } });
    if (!zona) {
      throw new NotFoundException(`Zona ${nombre} no encontrada`);
    }
    return zona;
  }

  async create(dto: CrearZonaDto): Promise<Zona> {
    const existe = await this.zonaRepo.findOne({
      where: { nombre: dto.nombre }
    });
    if (existe) {
      throw new ConflictException(`La zona ${dto.nombre} ya existe`);
    }
    const zona = this.zonaRepo.create(dto);
    return this.zonaRepo.save(zona);
  }

  async update(id: number, dto: ActualizarZonaDto): Promise<Zona> {
    const zona = await this.findOne(id);
    Object.assign(zona, dto);
    return this.zonaRepo.save(zona);
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const zona = await this.findOne(id);
    await this.zonaRepo.remove(zona);
    return { mensaje: 'Zona eliminada correctamente' };
  }

  async getResumen() {
    const zonas = await this.findAll();
    const criticas = zonas.filter(z => z.estado === EstadoZona.CRITICA).length;
    const enAlerta = zonas.filter(z => z.estado === EstadoZona.ALERTA).length;
    const totalDomicilios = zonas.reduce((acc, z) => acc + z.totalDomicilios, 0);
    const coberturaPromedio = zonas.length > 0
      ? Math.round(zonas.reduce((acc, z) => acc + z.cobertura, 0) / zonas.length)
      : 0;
    const consumoTotal = zonas.reduce((acc, z) => acc + z.consumoMensual, 0);

    return {
      total: zonas.length,
      criticas,
      enAlerta,
      totalDomicilios,
      coberturaPromedio,
      consumoTotal,
    };
  }

  async inicializarZonas(): Promise<void> {
    const zonasIniciales = [
      { nombre: 'Zona Norte', sector: 'Norte', descripcion: 'Sector residencial norte de Potosi', poblacion: 4200, clasificacion: 'prioritaria' as any },
      { nombre: 'Zona Sur', sector: 'Sur', descripcion: 'Sector sur con zonas de dificil acceso', poblacion: 3100, clasificacion: 'prioritaria' as any },
      { nombre: 'Zona Centro', sector: 'Centro', descripcion: 'Centro historico y comercial de Potosi', poblacion: 5800, clasificacion: 'normal' as any },
      { nombre: 'Zona Este', sector: 'Este', descripcion: 'Zona universitaria y residencial este', poblacion: 2400, clasificacion: 'normal' as any },
      { nombre: 'Zona Oeste', sector: 'Oeste', descripcion: 'Sector periurbano oeste', poblacion: 980, clasificacion: 'secundaria' as any },
    ];

    for (const z of zonasIniciales) {
      const existe = await this.zonaRepo.findOne({ where: { nombre: z.nombre } });
      if (!existe) {
        await this.zonaRepo.save(this.zonaRepo.create(z));
      }
    }
    console.log('Zonas iniciales creadas');
  }
}