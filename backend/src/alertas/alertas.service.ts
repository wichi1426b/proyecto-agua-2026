import {
  Injectable, NotFoundException, Optional, Logger
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import {
  Alerta, TipoAlerta, CategoriaAlerta,
  EstadoAlerta
} from './entities/alerta.entity';
import { CrearAlertaDto } from './dto/crear-alerta.dto';
import { ConfiguracionService } from '../configuracion/configuracion.service';
import { CorreoService } from '../notificaciones/correo.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

// Valores por defecto; el administrador los cambia en Configuracion > Umbrales
const UMBRALES = {
  NIVEL_CRITICO: 25,
  NIVEL_MINIMO: 50,
  PH_MINIMO: 6.5,
  PH_MAXIMO: 8.5,
  TURBIDEZ_MAXIMA: 5,
};

@Injectable()
export class AlertasService {

  constructor(
    @InjectRepository(Alerta)
    private alertaRepo: Repository<Alerta>,
    @Optional() private configuracion?: ConfiguracionService,
    @Optional() private correo?: CorreoService,
    @Optional() private notificaciones?: NotificacionesService,
  ) {}

  private readonly logger = new Logger(AlertasService.name);

  /** Umbrales vigentes: los de Configuracion, o los por defecto si no hay BD */
  private async umbrales() {
    const c = this.configuracion;
    if (!c) return UMBRALES;
    return {
      NIVEL_CRITICO: await c.numero('nivel_critico', UMBRALES.NIVEL_CRITICO),
      NIVEL_MINIMO: await c.numero('nivel_minimo', UMBRALES.NIVEL_MINIMO),
      PH_MINIMO: await c.numero('ph_minimo', UMBRALES.PH_MINIMO),
      PH_MAXIMO: await c.numero('ph_maximo', UMBRALES.PH_MAXIMO),
      TURBIDEZ_MAXIMA: await c.numero('turbidez_maxima', UMBRALES.TURBIDEZ_MAXIMA),
    };
  }

  /** Correo al administrador cuando se crea una alerta critica (si esta activado) */
  private async correoCritico(dto: CrearAlertaDto): Promise<void> {
    try {
      if (!this.configuracion || !this.correo || dto.tipo !== TipoAlerta.CRITICO) return;
      if (!(await this.configuracion.activo('alertas_email', false))) return;
      const para = (await this.configuracion.valor('email_alertas', '')).trim();
      if (!para) return;
      await this.correo.enviar({
        para,
        asunto: `AquaMonitor — Alerta critica: ${dto.mensaje}`,
        texto: `${dto.mensaje}\n${dto.detalle ?? ''}\nZona: ${dto.zona ?? '—'}  Tanque: ${dto.tanque ?? '—'}`,
        html: `<p><b>${dto.mensaje}</b></p><p>${dto.detalle ?? ''}</p><p>Zona: ${dto.zona ?? '—'} · Tanque: ${dto.tanque ?? '—'}</p>`,
      });
    } catch (e) {
      this.logger.warn(`No se pudo enviar el correo de alerta: ${(e as Error).message}`);
    }
  }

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

  /** Aviso interno para operadores y administradores (aparece en Alertas) */
  async avisarPersonal(datos: {
    tipo?: TipoAlerta; categoria: CategoriaAlerta; mensaje: string;
    detalle?: string; zona?: string; tanque?: string;
  }): Promise<void> {
    try {
      await this.create({
        tipo: datos.tipo ?? TipoAlerta.WARNING,
        categoria: datos.categoria,
        mensaje: datos.mensaje.slice(0, 200),
        detalle: datos.detalle?.slice(0, 300),
        zona: datos.zona || '—',
        tanque: datos.tanque || '—',
      } as any);
    } catch {
      // un aviso interno nunca debe romper la operacion principal
    }
  }

  /**
   * Atender una alerta. Con accion 'enviar_personal' ademas se avisa por correo a los
   * clientes afectados que iran tecnicos en `dias` dias. Devuelve la alerta y a cuantos se aviso.
   */
  async atender(
    id: number,
    atendidaPor: string,
    opciones: { accion?: 'revisada' | 'enviar_personal'; dias?: number } = {},
  ): Promise<Alerta & { clientesAvisados?: number }> {
    const alerta = await this.findOne(id);
    alerta.estado = EstadoAlerta.ATENDIDA;
    alerta.atendidaPor = atendidaPor;
    alerta.fechaAtendida = new Date();
    const guardada: Alerta & { clientesAvisados?: number } = await this.alertaRepo.save(alerta);
    if (opciones.accion === 'enviar_personal' && this.notificaciones && alerta.tanque && alerta.tanque !== '—') {
      const contacto = this.configuracion ? (await this.configuracion.valor('contacto_atencion', '')).trim() : '';
      const motivo = ({ nivel: 'el nivel de agua', ph: 'la calidad del agua (pH)', fuga: 'una fuga' } as Record<string, string>)[alerta.categoria]
        ?? 'el servicio de agua';
      try {
        guardada.clientesAvisados = await this.notificaciones.avisarAtencion(alerta.tanque, motivo, opciones.dias ?? 3, contacto);
      } catch (e) {
        this.logger.warn(`No se pudo avisar a los clientes: ${(e as Error).message}`);
        guardada.clientesAvisados = 0;
      }
    }
    return guardada;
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

  // Evita el "diluvio" de alertas: si ya hay una alerta activa de la misma
  // categoria para el mismo tanque, no se crea otra por cada lectura.
  private async crearSinDuplicar(dto: CrearAlertaDto): Promise<void> {
    const existente = await this.alertaRepo.findOne({
      where: {
        estado: EstadoAlerta.ACTIVA,
        categoria: dto.categoria,
        tanque: dto.tanque,
      },
    });
    if (existente) return;
    // Si ya se atendio hace poco (personal en camino), no se vuelve a abrir la misma alerta
    // mientras el problema siga: se espera el tiempo de silencio configurado.
    const horas = this.configuracion ? await this.configuracion.numero('alertas_silencio_horas', 24) : 0;
    if (horas > 0) {
      const desde = new Date(Date.now() - horas * 3600_000);
      const reciente = await this.alertaRepo.findOne({
        where: { estado: EstadoAlerta.ATENDIDA, categoria: dto.categoria, tanque: dto.tanque, fechaAtendida: MoreThan(desde) },
      });
      if (reciente) return;
    }
    await this.create(dto);
    await this.correoCritico(dto);
  }

  /** Al borrar un tanque se borran tambien sus alertas (si no, quedan alertas de algo que ya no existe) */
  async borrarPorTanque(nombre: string): Promise<number> {
    const r = await this.alertaRepo.delete({ tanque: nombre });
    return r.affected ?? 0;
  }

  // Limpieza del historial (solo administrador)
  async limpiar(modo: 'atendidas' | 'todas'): Promise<{ mensaje: string }> {
    const lista = modo === 'todas'
      ? await this.findAll()
      : (await this.findAll()).filter(a => a.estado === EstadoAlerta.ATENDIDA);
    if (lista.length) await this.alertaRepo.remove(lista);
    return { mensaje: `${lista.length} alertas eliminadas` };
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
    const UMBRALES = await this.umbrales();

    // Verificar nivel — ISO 24512:2007
    if (datos.nivel !== undefined) {
      if (datos.nivel < UMBRALES.NIVEL_CRITICO) {
        await this.crearSinDuplicar({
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
        await this.crearSinDuplicar({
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
        await this.crearSinDuplicar({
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