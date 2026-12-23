import { Injectable, Logger, OnModuleDestroy, ConflictException } from '@nestjs/common';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { TanquesService } from '../tanques/tanques.service';
import { CalidadService } from '../calidad/calidad.service';
import { WebsocketGateway } from '../websocket/websocket.gateway';

export type Escenario = 'ok' | 'advertencia' | 'critico';

const PREFIJO = '[SIM] ';
const INTERVALO_MS = 5000;

interface Plantilla {
  zona: string;
  escenario: Escenario;
  // que parametros salen de norma en este prototipo
  nivel: boolean;
  ph: boolean;
}

// 10 prototipos: 5 bien, 2 en advertencia y 3 criticos
const PLANTILLAS: Plantilla[] = [
  { zona: 'Zona Norte',  escenario: 'ok',          nivel: false, ph: false },
  { zona: 'Zona Norte',  escenario: 'ok',          nivel: false, ph: false },
  { zona: 'Zona Sur',    escenario: 'ok',          nivel: false, ph: false },
  { zona: 'Zona Centro', escenario: 'ok',          nivel: false, ph: false },
  { zona: 'Zona Este',   escenario: 'ok',          nivel: false, ph: false },
  { zona: 'Zona Sur',    escenario: 'advertencia', nivel: true,  ph: false },
  { zona: 'Zona Centro', escenario: 'advertencia', nivel: false, ph: true  },
  { zona: 'Zona Oeste',  escenario: 'critico',     nivel: true,  ph: false },
  { zona: 'Zona Este',   escenario: 'critico',     nivel: false, ph: true  },
  { zona: 'Zona Oeste',  escenario: 'critico',     nivel: true,  ph: true  },
];

const aleatorio = (min: number, max: number) => min + Math.random() * (max - min);
const redondear = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

@Injectable()
export class SimulacionService implements OnModuleDestroy {

  private readonly logger = new Logger(SimulacionService.name);
  private temporizador: NodeJS.Timeout | null = null;
  // escenario forzado por tanque (si no esta, se deduce de su plantilla)
  private escenarios = new Map<number, Escenario>();

  constructor(
    private tanques: TanquesService,
    private calidad: CalidadService,
    private ws: WebsocketGateway,
  ) {}

  onModuleDestroy() { this.detenerTemporizador(); }

  private detenerTemporizador() {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }

  private async tanquesSim(): Promise<Tanque[]> {
    const todos = await this.tanques.findAll();
    return todos.filter((t) => t.nombre.startsWith(PREFIJO))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  private indice(t: Tanque): number {
    const n = parseInt(t.nombre.replace(PREFIJO, '').replace(/\D/g, ''), 10);
    return isNaN(n) ? 0 : n - 1;
  }

  private escenarioDe(t: Tanque): Escenario {
    return this.escenarios.get(t.id) ?? PLANTILLAS[this.indice(t)]?.escenario ?? 'ok';
  }

  /** Valores de nivel y pH acordes al escenario (con un poco de variacion) */
  private valores(escenario: Escenario, idx: number) {
    const p = PLANTILLAS[idx] ?? PLANTILLAS[0];
    if (escenario === 'ok') {
      return { nivel: aleatorio(62, 92), ph: aleatorio(6.9, 7.5) };
    }
    if (escenario === 'advertencia') {
      return {
        nivel: p.nivel || !p.ph ? aleatorio(30, 46) : aleatorio(58, 80),
        ph: p.ph ? (Math.random() < 0.5 ? aleatorio(6.5, 6.65) : aleatorio(8.35, 8.5)) : aleatorio(6.9, 7.5),
      };
    }
    return {
      nivel: p.nivel || !p.ph ? aleatorio(6, 21) : aleatorio(55, 80),
      ph: p.ph ? (Math.random() < 0.5 ? aleatorio(5.6, 6.2) : aleatorio(8.8, 9.4)) : aleatorio(6.9, 7.5),
    };
  }

  /** Calidad del agua coherente con el escenario (turbidez, cloro, temperatura) */
  private medicionCalidad(t: Tanque, escenario: Escenario, ph: number) {
    const mal = escenario === 'critico';
    const medio = escenario === 'advertencia';
    return {
      tanqueId: t.id, tanqueNombre: t.nombre, zona: t.zona,
      ph: redondear(ph, 2),
      turbidez: redondear(mal ? aleatorio(5.5, 9) : medio ? aleatorio(3.5, 4.8) : aleatorio(0.5, 2), 1),
      cloro: redondear(mal ? aleatorio(0.02, 0.15) : medio ? aleatorio(0.22, 0.3) : aleatorio(0.4, 0.8), 2),
      temperatura: redondear(aleatorio(12, 22), 1),
      observaciones: 'Medicion simulada (prototipo)',
    };
  }

  async iniciar() {
    let existentes = await this.tanquesSim();
    // Crear los que falten (nunca duplica)
    const nombres = new Set(existentes.map((t) => t.nombre));
    for (let i = 0; i < PLANTILLAS.length; i++) {
      const nombre = `${PREFIJO}Prototipo ${String(i + 1).padStart(2, '0')}`;
      if (nombres.has(nombre)) continue;
      const pl = PLANTILLAS[i];
      const v = this.valores(pl.escenario, i);
      await this.tanques.create({
        nombre, tipo: TipoTanque.DOMICILIARIO, zona: pl.zona,
        direccion: 'Prototipo simulado (sin hardware)', capacidad: 1100,
        nivelActual: redondear(v.nivel), ph: redondear(v.ph, 2), activo: true,
      } as any);
    }
    existentes = await this.tanquesSim();

    // Una medicion de calidad inicial por prototipo (para el estado del agua)
    for (const t of existentes) {
      const esc = this.escenarioDe(t);
      const v = this.valores(esc, this.indice(t));
      try { await this.calidad.create(this.medicionCalidad(t, esc, v.ph) as any); }
      catch (e: any) { this.logger.warn(`Calidad simulada: ${e?.message}`); }
    }

    this.detenerTemporizador();
    this.temporizador = setInterval(() => this.tick().catch((e) =>
      this.logger.error(`Simulacion: ${e?.message}`)), INTERVALO_MS);
    this.logger.log('Simulacion de prototipos iniciada');
    return this.estado();
  }

  detener() {
    this.detenerTemporizador();
    this.logger.log('Simulacion de prototipos detenida');
    return this.estado();
  }

  async eliminar() {
    this.detenerTemporizador();
    const lista = await this.tanquesSim();
    for (const t of lista) {
      await this.tanques.remove(t.id);
      this.escenarios.delete(t.id);
    }
    return { mensaje: `Se eliminaron ${lista.length} prototipos simulados y sus datos.`, ...(await this.estado()) };
  }

  async forzarEscenario(id: number, escenario: Escenario) {
    const t = await this.tanques.findOne(id);
    if (!t.nombre.startsWith(PREFIJO)) {
      throw new ConflictException('Solo se puede cambiar el escenario de un prototipo simulado');
    }
    this.escenarios.set(id, escenario);
    await this.aplicarLectura(t);
    return this.estado();
  }

  /** Genera y guarda una lectura nueva para un prototipo */
  private async aplicarLectura(t: Tanque) {
    const esc = this.escenarioDe(t);
    const objetivo = this.valores(esc, this.indice(t));
    // acercarse al objetivo poco a poco, como un sensor real
    const nivel = Math.max(0, Math.min(100, t.nivelActual + (objetivo.nivel - t.nivelActual) * 0.35 + aleatorio(-1.2, 1.2)));
    const ph = Math.max(0, Math.min(14, (t.ph ?? 7) + (objetivo.ph - (t.ph ?? 7)) * 0.35 + aleatorio(-0.05, 0.05)));
    const actualizado = await this.tanques.actualizarLectura(t.id, {
      nivelActual: redondear(nivel), ph: redondear(ph, 2),
    } as any, true);
    this.ws.emitirLecturaNivel({
      tanqueId: t.id, tanqueNombre: t.nombre, zona: t.zona,
      nivel: actualizado.nivelActual, estado: actualizado.estado, timestamp: new Date(),
    });
  }

  private async tick() {
    for (const t of await this.tanquesSim()) await this.aplicarLectura(t);
  }

  /** Estado combinado de nivel y pH: ok | advertencia | critico */
  private general(t: Tanque): Escenario {
    const nivel: Escenario = t.nivelActual >= 50 ? 'ok' : t.nivelActual >= 25 ? 'advertencia' : 'critico';
    const ph = t.ph ?? 7;
    const estadoPh: Escenario = ph < 6.5 || ph > 8.5 ? 'critico' : (ph < 6.8 || ph > 8.2 ? 'advertencia' : 'ok');
    const orden = { ok: 0, advertencia: 1, critico: 2 };
    return orden[nivel] >= orden[estadoPh] ? nivel : estadoPh;
  }

  async estado() {
    const lista = await this.tanquesSim();
    return {
      activa: this.temporizador !== null,
      intervaloSegundos: INTERVALO_MS / 1000,
      tanques: lista.map((t) => ({
        id: t.id, nombre: t.nombre.replace(PREFIJO, ''), zona: t.zona,
        nivelActual: t.nivelActual, ph: t.ph, estado: t.estado, general: this.general(t),
        escenario: this.escenarioDe(t), ultimaLectura: t.ultimaLectura,
      })),
    };
  }
}
