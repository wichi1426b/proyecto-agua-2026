import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import { TanquesService } from '../tanques/tanques.service';
import { AlertasService } from '../alertas/alertas.service';
import { CalidadService } from '../calidad/calidad.service';
import { WebsocketGateway } from '../websocket/websocket.gateway';

@Injectable()
export class SerialService implements OnModuleInit, OnModuleDestroy {

  private readonly logger = new Logger(SerialService.name);
  private puerto: SerialPort | null = null;
  private parser: ReadlineParser | null = null;
  private conectado = false;

  // Configurables por .env: SERIAL_PORT (COM3, /dev/ttyUSB0...), SERIAL_BAUD, SERIAL_ENABLED
  private readonly PUERTO_COM: string;
  private readonly BAUD_RATE: number;
  private readonly HABILITADO: boolean;

  constructor(
    private configService: ConfigService,
    private tanquesService: TanquesService,
    private alertasService: AlertasService,
    private calidadService: CalidadService,
    private wsGateway: WebsocketGateway,
  ) {
    this.PUERTO_COM = this.configService.get<string>('SERIAL_PORT') || 'COM3';
    this.BAUD_RATE = Number(this.configService.get<string>('SERIAL_BAUD')) || 9600;
    this.HABILITADO = this.configService.get<string>('SERIAL_ENABLED') !== 'false';
  }

  onModuleInit() {
    if (!this.HABILITADO) {
      this.logger.log('Puerto serial deshabilitado (SERIAL_ENABLED=false) — modo simulacion');
      return;
    }
    this.conectarArduino();
  }

  onModuleDestroy() {
    this.desconectar();
  }

  conectarArduino(): void {
    try {
      this.logger.log(`Conectando al Arduino en ${this.PUERTO_COM}...`);

      this.puerto = new SerialPort({
        path: this.PUERTO_COM,
        baudRate: this.BAUD_RATE,
        autoOpen: false,
      });

      this.parser = this.puerto.pipe(
        new ReadlineParser({ delimiter: '\n' })
      );

      this.puerto.open((err) => {
        if (err) {
          this.conectado = false;
          this.logger.warn(
            `Arduino no disponible en ${this.PUERTO_COM} — modo simulacion activo`
          );
          return;
        }
        this.conectado = true;
        this.logger.log(`Arduino conectado en ${this.PUERTO_COM}`);
      });

      this.parser.on('data', async (linea: string) => {
        await this.procesarLinea(linea.trim());
      });

      this.puerto.on('error', (err) => {
        this.conectado = false;
        this.logger.error(`Error Serial: ${err.message}`);
      });

      this.puerto.on('close', () => {
        this.conectado = false;
        this.logger.warn('Puerto Serial cerrado');
        // Reintentar conexion cada 10 segundos
        setTimeout(() => this.conectarArduino(), 10000);
      });

    } catch (error) {
      this.conectado = false;
      this.logger.warn(
        `No se pudo conectar al Arduino — modo simulacion activo`
      );
    }
  }

  async procesarLinea(linea: string): Promise<void> {
    // Solo procesar lineas JSON
    if (!linea.startsWith('{')) return;

    try {
      const datos = JSON.parse(linea);
      this.logger.log(
        `Arduino → nivel: ${datos.nivel}% distancia: ${datos.distancia}cm`
      );

      // Actualizar nivel del tanque en MySQL
      if (datos.tanqueId && datos.nivel !== undefined) {
        await this.tanquesService.actualizarLectura(datos.tanqueId, {
          nivelActual: parseFloat(datos.nivel),
          ph: datos.ph,
        });

        // Verificar umbrales y generar alertas automaticas
        const tanque = await this.tanquesService.findOne(datos.tanqueId);
        await this.alertasService.verificarUmbrales({
          tanqueId: datos.tanqueId,
          tanqueNombre: tanque.nombre,
          zona: tanque.zona,
          nivel: parseFloat(datos.nivel),
          ph: datos.ph,
        });

        // Registrar calidad si tiene pH
        if (datos.ph !== undefined) {
          await this.calidadService.create({
            tanqueId: datos.tanqueId,
            tanqueNombre: tanque.nombre,
            zona: tanque.zona,
            ph: parseFloat(datos.ph),
            dispositivoId: `arduino-serial-${this.PUERTO_COM}`,
          });
        }

        // Emitir datos en tiempo real via WebSocket al dashboard
        this.wsGateway.emitirLecturaNivel({
          tanqueId: datos.tanqueId,
          tanqueNombre: tanque.nombre,
          zona: tanque.zona,
          nivel: parseFloat(datos.nivel),
          estado: parseFloat(datos.nivel) < 25 ? 'critico'
            : parseFloat(datos.nivel) < 50 ? 'minimo' : 'optimo',
          timestamp: new Date(),
        });

        // Actualizar dashboard
        this.wsGateway.emitirActualizacionDashboard({
          tipo: 'serial',
          tanqueId: datos.tanqueId,
          nivel: datos.nivel,
          timestamp: new Date(),
        });
      }

    } catch (error) {
      // Ignorar lineas que no son JSON valido
    }
  }

  desconectar(): void {
    if (this.puerto && this.puerto.isOpen) {
      this.puerto.close();
    }
  }

  getEstado(): { conectado: boolean; puerto: string; mensaje: string } {
    return {
      conectado: this.conectado,
      puerto: this.PUERTO_COM,
      mensaje: this.conectado
        ? `Arduino conectado en ${this.PUERTO_COM}`
        : 'Arduino no conectado — modo simulacion activo',
    };
  }
}