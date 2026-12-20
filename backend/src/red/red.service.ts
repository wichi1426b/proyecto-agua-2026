import {
  Injectable, NotFoundException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sector, EstadoSector } from './entities/sector.entity';
import { Fuga, SeveridadFuga } from './entities/fuga.entity';
import { CrearSectorDto } from './dto/crear-sector.dto';
import { CrearFugaDto } from './dto/crear-fuga.dto';

@Injectable()
export class RedService {

  constructor(
    @InjectRepository(Sector)
    private sectorRepo: Repository<Sector>,
    @InjectRepository(Fuga)
    private fugaRepo: Repository<Fuga>,
  ) {}

  // ─── SECTORES ─────────────────────────────────────────────────────
  async findAllSectores(): Promise<Sector[]> {
    return this.sectorRepo.find({
      order: { zona: 'ASC', nombre: 'ASC' }
    });
  }

  async findSectorById(id: number): Promise<Sector> {
    const sector = await this.sectorRepo.findOne({ where: { id } });
    if (!sector) throw new NotFoundException(`Sector #${id} no encontrado`);
    return sector;
  }

  async createSector(dto: CrearSectorDto): Promise<Sector> {
    const sector = this.sectorRepo.create(dto);
    return this.sectorRepo.save(sector);
  }

  async updateSector(id: number, dto: Partial<CrearSectorDto>): Promise<Sector> {
    const sector = await this.findSectorById(id);
    Object.assign(sector, dto);
    return this.sectorRepo.save(sector);
  }

  async deleteSector(id: number): Promise<{ mensaje: string }> {
    const sector = await this.findSectorById(id);
    await this.sectorRepo.remove(sector);
    return { mensaje: 'Sector eliminado correctamente' };
  }

  // ─── FUGAS ────────────────────────────────────────────────────────
  async findAllFugas(): Promise<Fuga[]> {
    return this.fugaRepo.find({
      order: { fechaDeteccion: 'DESC' }
    });
  }

  async findFugasActivas(): Promise<Fuga[]> {
    return this.fugaRepo.find({
      where: { estado: 'detectada' },
      order: { fechaDeteccion: 'DESC' }
    });
  }

  async findFugaById(id: number): Promise<Fuga> {
    const fuga = await this.fugaRepo.findOne({ where: { id } });
    if (!fuga) throw new NotFoundException(`Fuga #${id} no encontrada`);
    return fuga;
  }

  async createFuga(dto: CrearFugaDto): Promise<Fuga> {
    const fuga = this.fugaRepo.create({
      ...dto,
      estado: 'detectada',
      severidad: dto.severidad || SeveridadFuga.LEVE,
    });
    return this.fugaRepo.save(fuga);
  }

  async atenderFuga(id: number): Promise<Fuga> {
    const fuga = await this.findFugaById(id);
    fuga.estado = 'en_reparacion';
    return this.fugaRepo.save(fuga);
  }

  async repararFuga(id: number): Promise<Fuga> {
    const fuga = await this.findFugaById(id);
    fuga.estado = 'reparada';
    fuga.fechaReparacion = new Date();
    return this.fugaRepo.save(fuga);
  }

  async deleteFuga(id: number): Promise<{ mensaje: string }> {
    const fuga = await this.findFugaById(id);
    await this.fugaRepo.remove(fuga);
    return { mensaje: 'Fuga eliminada correctamente' };
  }

  // ─── RESUMEN ──────────────────────────────────────────────────────
  async getResumenRed() {
    const sectores = await this.findAllSectores();
    const fugas = await this.findAllFugas();
    const fugasActivas = fugas.filter(f => f.estado === 'detectada');

    const presionPromedio = sectores.length > 0
      ? parseFloat((sectores.reduce(
          (acc, s) => acc + s.presion, 0
        ) / sectores.length).toFixed(1))
      : 0;

    const caudalTotal = parseFloat(
      sectores.reduce((acc, s) => acc + s.caudal, 0).toFixed(1)
    );

    const longitudTotal = parseFloat(
      sectores.reduce((acc, s) => acc + s.longitudRed, 0).toFixed(1)
    );

    const perdidaTotal = parseFloat(
      fugasActivas.reduce((acc, f) => acc + f.perdidaEstimada, 0).toFixed(1)
    );

    return {
      totalSectores: sectores.length,
      sectoresActivos: sectores.filter(s => s.estado === EstadoSector.ACTIVO).length,
      sectoresCriticos: sectores.filter(s => s.estado === EstadoSector.CRITICO).length,
      totalFugas: fugas.length,
      fugasActivas: fugasActivas.length,
      fugasGraves: fugasActivas.filter(
        f => f.severidad === SeveridadFuga.GRAVE
      ).length,
      presionPromedio,
      caudalTotal,
      longitudTotal,
      perdidaTotal,
    };
  }

  // ─── INICIALIZAR DATOS DEMO ───────────────────────────────────────
  async inicializarDatosDemo(): Promise<void> {
    const count = await this.sectorRepo.count();
    if (count > 0) return;

    const sectoresDemo = [
      {
        nombre: 'Sector Norte A',
        zona: 'Zona Norte',
        estado: EstadoSector.ACTIVO,
        presion: 52.4,
        caudal: 8.2,
        domiciliosConectados: 45,
        longitudRed: 3.2,
        latitud: -19.576,
        longitud: -65.754,
      },
      {
        nombre: 'Sector Norte B',
        zona: 'Zona Norte',
        estado: EstadoSector.ALERTA,
        presion: 38.1,
        caudal: 5.8,
        domiciliosConectados: 44,
        longitudRed: 2.8,
        latitud: -19.578,
        longitud: -65.751,
      },
      {
        nombre: 'Sector Sur A',
        zona: 'Zona Sur',
        estado: EstadoSector.CRITICO,
        presion: 28.5,
        caudal: 3.2,
        domiciliosConectados: 38,
        longitudRed: 2.4,
        latitud: -19.590,
        longitud: -65.756,
      },
      {
        nombre: 'Sector Sur B',
        zona: 'Zona Sur',
        estado: EstadoSector.MANTENIMIENTO,
        presion: 0,
        caudal: 0,
        domiciliosConectados: 34,
        longitudRed: 2.1,
        latitud: -19.592,
        longitud: -65.758,
      },
      {
        nombre: 'Sector Centro A',
        zona: 'Zona Centro',
        estado: EstadoSector.ACTIVO,
        presion: 55.8,
        caudal: 12.4,
        domiciliosConectados: 56,
        longitudRed: 4.1,
        latitud: -19.583,
        longitud: -65.752,
      },
      {
        nombre: 'Sector Centro B',
        zona: 'Zona Centro',
        estado: EstadoSector.ACTIVO,
        presion: 48.2,
        caudal: 9.8,
        domiciliosConectados: 48,
        longitudRed: 3.6,
        latitud: -19.585,
        longitud: -65.750,
      },
      {
        nombre: 'Sector Este A',
        zona: 'Zona Este',
        estado: EstadoSector.ACTIVO,
        presion: 58.4,
        caudal: 7.2,
        domiciliosConectados: 53,
        longitudRed: 3.8,
        latitud: -19.579,
        longitud: -65.748,
      },
      {
        nombre: 'Sector Oeste A',
        zona: 'Zona Oeste',
        estado: EstadoSector.ALERTA,
        presion: 35.2,
        caudal: 4.1,
        domiciliosConectados: 30,
        longitudRed: 2.6,
        latitud: -19.588,
        longitud: -65.762,
      },
    ];

    for (const s of sectoresDemo) {
      await this.sectorRepo.save(this.sectorRepo.create(s));
    }

    // Fugas demo
    const fugasDemo = [
      {
        sector: 'Sector Sur A',
        zona: 'Zona Sur',
        ubicacion: 'Calle Sucre 234 — frente al parque',
        severidad: SeveridadFuga.GRAVE,
        estado: 'detectada',
        perdidaEstimada: 180,
        descripcion: 'Rotura en tuberia principal de 4 pulgadas',
        reportadoPor: 'Sensor IoT',
        latitud: -19.591,
        longitud: -65.757,
      },
      {
        sector: 'Sector Oeste A',
        zona: 'Zona Oeste',
        ubicacion: 'Av. Universitaria km 3 — esquina con Calle 5',
        severidad: SeveridadFuga.MODERADA,
        estado: 'en_reparacion',
        perdidaEstimada: 85,
        descripcion: 'Fuga en union de tuberias secundarias',
        reportadoPor: 'Operador Luis Quispe',
        latitud: -19.589,
        longitud: -65.763,
      },
      {
        sector: 'Sector Norte B',
        zona: 'Zona Norte',
        ubicacion: 'Calle Bolivar 567 — interseccion con Calle Junin',
        severidad: SeveridadFuga.LEVE,
        estado: 'detectada',
        perdidaEstimada: 25,
        descripcion: 'Goteo en valvula de control',
        reportadoPor: 'Ciudadano',
        latitud: -19.577,
        longitud: -65.752,
      },
    ];

    for (const f of fugasDemo) {
      await this.fugaRepo.save(this.fugaRepo.create(f as any));
    }

    console.log('Datos de red inicializados');
  }
}