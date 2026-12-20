import {
  Injectable, NotFoundException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Alerta, TipoAlerta, CategoriaAlerta,
  EstadoAlerta
} from './entities/alerta.entity';
import { CrearAlertaDto } from './dto/crear-alerta.dto';

// Umbrales basados en ISO 24512 y DS 24176 Bolivia
const UMBRALES = {
  NIVEL_CRITICO: 25,    // ISO 24512
  NIVEL_MINIMO: 50,     // ISO 24512
  PH_MINIMO: 6.5,       // DS 24176
  PH_MAXIMO: 8.5,       // DS 24176
  TURBIDEZ_MAXIMA: 5,   // DS 24176 — NTU
};

@Injectable()
export class AlertasService {

  constructor(
    @InjectRepository(Alerta)
    private alertaRepo: Repository<Alerta>,
  ) {}

  async findAll(): Promise<Alerta[]> {
    return this.alertaRepo.find({
      order: { fechaCreacion: 'DESC' }
    });
  }

  async findActivas(): Promise<Alerta[]> {
    return this.alertaRepo.find({
      where: { estado: EstadoAlerta.ACTIVA },
      order: { fechaCreacion: 'DESC' }
    });
  }

  async findHistorial(): Promise<Alerta[]> {
    return this.alertaRepo.find({
      where: { estado: EstadoAlerta.ATENDIDA },
      order: { fechaCreacion: 'DESC' }
    });
  }

  async findByZona(zona: string): Promise<Alerta[]> {
    return this.alertaRepo.find({
      where: { zona },
      order: { fechaCreacion: 'DESC' }
    });
  }

  async findOne(id: number): Promise<Alerta> {
    const alerta = await this.alertaRepo.findOne({ where: { id } });
    if (!alerta) {
      throw new NotFoundException(`Alerta #${id} no encontrada`);
    }
    return alerta;
  }

  async create(dto: CrearAlertaDto): Promise<Alerta> {
    const alerta = this.alertaRepo.create(dto);
    return this.alertaRepo.save(alerta);
  }

  async atender(
    id: number,
    atendidaPor: string
  ): Promise<Alerta> {
    const alerta = await this.findOne(id);
    alerta.estado = EstadoAlerta.ATENDIDA;
    alerta.atendidaPor = atendidaPor;
    alerta.fechaAtendida = new Date();
    return this.alertaRepo.save(alerta);
  }

  async atenderTodas(atendidaPor: string): Promise<{ mensaje: string }> {
    const activas = await this.findActivas();
    for (const alerta of activas) {
      alerta.estado = EstadoAlerta.ATENDIDA;
      alerta.atendidaPor = atendidaPor;
      alerta.fechaAtendida = new Date();
      await this.alertaRepo.save(alerta);
    }
    return { mensaje: `${activas.length} alertas atendidas` };
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const alerta = await this.findOne(id);
    await this.alertaRepo.remove(alerta);
    return { mensaje: 'Alerta eliminada correctamente' };
  }

  async getResumen() {
    const todas = await this.findAll();
    const activas = todas.filter(a => a.estado === EstadoAlerta.ACTIVA);
    return {
      totalActivas: activas.length,
      criticas: activas.filter(a => a.tipo === TipoAlerta.CRITICO).length,
      warnings: activas.filter(a => a.tipo === TipoAlerta.WARNING).length,
      info: activas.filter(a => a.tipo === TipoAlerta.INFO).length,
      totalAtendidas: todas.filter(a => a.estado === EstadoAlerta.ATENDIDA).length,
    };
  }

  // TODO: este metodo sera llamado por el modulo IoT
  // cuando el sensor Arduino envia datos via MQTT
  async verificarUmbrales(datos: {
    tanqueId: number;
    tanqueNombre: string;
    zona: string;
    nivel?: number;
    ph?: number;
  }): Promise<void> {

    // Verificar nivel — ISO 24512:2007
    if (datos.nivel !== undefined) {
      if (datos.nivel < UMBRALES.NIVEL_CRITICO) {
        await this.create({
          tipo: TipoAlerta.CRITICO,
          categoria: CategoriaAlerta.NIVEL,
          mensaje: `Nivel critico de agua detectado en ${datos.tanqueNombre}`,
          detalle: `Nivel actual: ${datos.nivel}% — Umbral critico: ${UMBRALES.NIVEL_CRITICO}% — ISO 24512`,
          zona: datos.zona,
          tanque: datos.tanqueNombre,
          valorDetectado: datos.nivel,
          umbralConfigurado: UMBRALES.NIVEL_CRITICO,
        });
      } else if (datos.nivel < UMBRALES.NIVEL_MINIMO) {
        await this.create({
          tipo: TipoAlerta.WARNING,
          categoria: CategoriaAlerta.NIVEL,
          mensaje: `Nivel minimo alcanzado en ${datos.tanqueNombre}`,
          detalle: `Nivel actual: ${datos.nivel}% — Umbral minimo: ${UMBRALES.NIVEL_MINIMO}% — ISO 24512`,
          zona: datos.zona,
          tanque: datos.tanqueNombre,
          valorDetectado: datos.nivel,
          umbralConfigurado: UMBRALES.NIVEL_MINIMO,
        });
      }
    }

    // Verificar pH — DS 24176 Bolivia
    if (datos.ph !== undefined) {
      if (datos.ph < UMBRALES.PH_MINIMO || datos.ph > UMBRALES.PH_MAXIMO) {
        await this.create({
          tipo: TipoAlerta.CRITICO,
          categoria: CategoriaAlerta.PH,
          mensaje: `pH fuera de rango en ${datos.tanqueNombre}`,
          detalle: `pH actual: ${datos.ph} — Rango DS 24176: ${UMBRALES.PH_MINIMO} a ${UMBRALES.PH_MAXIMO}`,
          zona: datos.zona,
          tanque: datos.tanqueNombre,
          valorDetectado: datos.ph,
          umbralConfigurado: datos.ph < UMBRALES.PH_MINIMO
            ? UMBRALES.PH_MINIMO
            : UMBRALES.PH_MAXIMO,
        });
      }
    }
  }
}