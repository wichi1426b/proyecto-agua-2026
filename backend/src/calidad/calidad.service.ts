import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CalidadAgua, EstadoCalidad
} from './entities/calidad.entity';
import { CrearCalidadDto } from './dto/crear-calidad.dto';
import { AlertasService } from '../alertas/alertas.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

// Umbrales DS 24176 Bolivia
const DS24176 = {
  PH_MIN: 6.5,
  PH_MAX: 8.5,
  TURBIDEZ_MAX: 5,
  CLORO_MIN: 0.2,
  CLORO_MAX: 1.0,
  TEMPERATURA_MAX: 30,
};

@Injectable()
export class CalidadService {

  constructor(
    @InjectRepository(CalidadAgua)
    private calidadRepo: Repository<CalidadAgua>,
    private alertasService: AlertasService,
    private notificaciones: NotificacionesService,
  ) {}

  private readonly logger = new Logger(CalidadService.name);

  async findAll(limite: number = 50): Promise<CalidadAgua[]> {
    return this.calidadRepo.find({
      order: { fechaMedicion: 'DESC' },
      take: limite,
    });
  }

  async findByTanque(
    tanqueId: number,
    limite: number = 20
  ): Promise<CalidadAgua[]> {
    return this.calidadRepo.find({
      where: { tanqueId },
      order: { fechaMedicion: 'DESC' },
      take: limite,
    });
  }

  async findByZona(zona: string): Promise<CalidadAgua[]> {
    return this.calidadRepo.find({
      where: { zona },
      order: { fechaMedicion: 'DESC' },
      take: 20,
    });
  }

  async findUltimas(): Promise<CalidadAgua[]> {
    // Ultima medicion de cada tanque (compatible con MySQL:
    // la de mayor id por tanque, que coincide con la mas reciente)
    return this.calidadRepo
      .createQueryBuilder('c')
      .where((qb) => {
        const ultimas = qb
          .subQuery()
          .select('MAX(c2.id)')
          .from(CalidadAgua, 'c2')
          .groupBy('c2.tanqueId')
          .getQuery();
        return `c.id IN ${ultimas}`;
      })
      .orderBy('c.tanqueId', 'ASC')
      .getMany();
  }

  async create(dto: CrearCalidadDto): Promise<CalidadAgua> {
    const estado = this.calcularEstado(dto);

    // Medicion anterior del mismo tanque, para saber si el estado del agua cambio
    const previa = await this.calidadRepo.findOne({
      where: { tanqueId: dto.tanqueId }, order: { id: 'DESC' },
    });

    const medicion = this.calidadRepo.create({
      ...dto,
      estado,
    });

    const guardado = await this.calidadRepo.save(medicion);

    // Verificar umbrales y generar alertas automaticas
    await this.verificarUmbralesCalidad(dto);

    // Avisar por correo a los clientes afectados (no bloquea ni rompe el guardado)
    this.notificaciones.avisarNuevaMedicion(previa, guardado)
      .catch((e) => this.logger.error(`Aviso a clientes: ${e?.message}`));

    return guardado;
  }

  async getResumen() {
    const todas = await this.findAll(100);
    const ultimas = await this.findUltimas();

    const phFueraRango = ultimas.filter(
      c => c.ph && (c.ph < DS24176.PH_MIN || c.ph > DS24176.PH_MAX)
    ).length;

    const turbidezAlta = ultimas.filter(
      c => c.turbidez && c.turbidez > DS24176.TURBIDEZ_MAX
    ).length;

    const phPromedio = ultimas.length > 0
      ? parseFloat((ultimas
          .filter(c => c.ph)
          .reduce((acc, c) => acc + c.ph, 0) / ultimas.length
        ).toFixed(2))
      : 0;

    const turbidezPromedio = ultimas.length > 0
      ? parseFloat((ultimas
          .filter(c => c.turbidez)
          .reduce((acc, c) => acc + c.turbidez, 0) / ultimas.length
        ).toFixed(2))
      : 0;

    return {
      totalMediciones: todas.length,
      phFueraRango,
      turbidezAlta,
      phPromedio,
      turbidezPromedio,
      cumplimientoDS24176: Math.round(
        ((ultimas.length - phFueraRango - turbidezAlta) / Math.max(ultimas.length, 1)) * 100
      ),
    };
  }

  async getEstadisticasPorZona() {
    const zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];
    const resultado: any[] = [];

    for (const zona of zonas) {
      const lecturas = await this.findByZona(zona);
      if (lecturas.length > 0) {
        const ultima = lecturas[0];
        resultado.push({
          zona,
          ph: ultima.ph,
          turbidez: ultima.turbidez,
          cloro: ultima.cloro,
          temperatura: ultima.temperatura,
          estado: ultima.estado,
          fechaMedicion: ultima.fechaMedicion,
          cumpleDS24176: ultima.estado !== EstadoCalidad.CRITICO,
        });
      }
    }

    return resultado;
  }

  private calcularEstado(dto: CrearCalidadDto): EstadoCalidad {
    let critico = false;
    let aceptable = false;

    if (dto.ph !== undefined) {
      if (dto.ph < DS24176.PH_MIN || dto.ph > DS24176.PH_MAX) critico = true;
    }

    if (dto.turbidez !== undefined) {
      if (dto.turbidez > DS24176.TURBIDEZ_MAX) critico = true;
      else if (dto.turbidez > DS24176.TURBIDEZ_MAX * 0.8) aceptable = true;
    }

    if (dto.cloro !== undefined) {
      if (dto.cloro < DS24176.CLORO_MIN || dto.cloro > DS24176.CLORO_MAX) aceptable = true;
    }

    if (dto.temperatura !== undefined) {
      if (dto.temperatura > DS24176.TEMPERATURA_MAX) critico = true;
    }

    if (critico) return EstadoCalidad.CRITICO;
    if (aceptable) return EstadoCalidad.ACEPTABLE;
    return EstadoCalidad.OPTIMO;
  }

  private async verificarUmbralesCalidad(dto: CrearCalidadDto): Promise<void> {
    if (dto.ph !== undefined &&
        (dto.ph < DS24176.PH_MIN || dto.ph > DS24176.PH_MAX)) {
      await this.alertasService.create({
        tipo: 'critico' as any,
        categoria: 'ph' as any,
        mensaje: `pH fuera de rango en ${dto.tanqueNombre}`,
        detalle: `pH: ${dto.ph} — Rango DS 24176: ${DS24176.PH_MIN} a ${DS24176.PH_MAX}`,
        zona: dto.zona,
        tanque: dto.tanqueNombre,
        valorDetectado: dto.ph,
        umbralConfigurado: dto.ph < DS24176.PH_MIN ? DS24176.PH_MIN : DS24176.PH_MAX,
      });
    }

    if (dto.turbidez !== undefined && dto.turbidez > DS24176.TURBIDEZ_MAX) {
      await this.alertasService.create({
        tipo: 'warning' as any,
        categoria: 'ph' as any,
        mensaje: `Turbidez elevada en ${dto.tanqueNombre}`,
        detalle: `Turbidez: ${dto.turbidez} NTU — Maximo DS 24176: ${DS24176.TURBIDEZ_MAX} NTU`,
        zona: dto.zona,
        tanque: dto.tanqueNombre,
        valorDetectado: dto.turbidez,
        umbralConfigurado: DS24176.TURBIDEZ_MAX,
      });
    }
  }

  async inicializarDatosDemo(): Promise<void> {
    const count = await this.calidadRepo.count();
    if (count > 0) return;

    const datosDemo = [
      { tanqueId: 1, tanqueNombre: 'Tanque Principal Norte', zona: 'Zona Norte', ph: 7.2, turbidez: 2.1, cloro: 0.5, temperatura: 16.4 },
      { tanqueId: 2, tanqueNombre: 'Tanque Principal Sur', zona: 'Zona Sur', ph: 5.8, turbidez: 8.2, cloro: 0.1, temperatura: 17.1 },
      { tanqueId: 3, tanqueNombre: 'Tanque Principal Centro', zona: 'Zona Centro', ph: 7.4, turbidez: 3.5, cloro: 0.6, temperatura: 15.8 },
      { tanqueId: 4, tanqueNombre: 'Tanque Principal Este', zona: 'Zona Este', ph: 7.1, turbidez: 1.8, cloro: 0.7, temperatura: 16.0 },
    ];

    for (const d of datosDemo) {
      await this.create(d as CrearCalidadDto);
    }

    console.log('Datos de calidad inicializados');
  }
}