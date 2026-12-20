import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as mqtt from 'mqtt';
import { Lectura, TipoLectura } from './entities/lectura.entity';
import {
  Dispositivo, EstadoDispositivo, TipoDispositivo
} from './entities/dispositivo.entity';
import { TanquesService } from '../tanques/tanques.service';
import { AlertasService } from '../alertas/alertas.service';
import { WebsocketGateway } from '../websocket/websocket.gateway';
import { LecturaMqttDto } from './dto/lectura-mqtt.dto';

@Injectable()
export class IotService implements OnModuleInit {

  private readonly logger = new Logger(IotService.name);
  private mqttClient: mqtt.MqttClient | null = null;
  private mqttConectado = false;

  constructor(
    @InjectRepository(Lectura)
    private lecturaRepo: Repository<Lectura>,
    @InjectRepository(Dispositivo)
    private dispositivoRepo: Repository<Dispositivo>,
    private tanquesService: TanquesService,
    private alertasService: AlertasService,
    private wsGateway: WebsocketGateway,
    private configService: ConfigService,
  ) {}

  onModuleInit() {
    this.logger.log('Modulo IoT iniciado — MQTT pendiente de configuracion');
    this.inicializarDispositivosDemo();
  }

  async inicializarDispositivosDemo(): Promise<void> {
    const dispositivosDemo = [
      {
        nombre: 'Arduino Nivel — Tanque Norte',
        tipo: TipoDispositivo.ARDUINO_NIVEL,
        tanque: 'Tanque Principal Norte',
        tanqueId: 1,
        zona: 'Zona Norte',
        ip: '192.168.1.101',
        version: 'v2.1.4',
        senal: 92,
        bateria: 85,
        lecturasPorMinuto: 4,
      },
      {
        nombre: 'Arduino pH — Tanque Norte',
        tipo: TipoDispositivo.ARDUINO_PH,
        tanque: 'Tanque Principal Norte',
        tanqueId: 1,
        zona: 'Zona Norte',
        ip: '192.168.1.102',
        version: 'v2.1.4',
        senal: 88,
        bateria: 90,
        lecturasPorMinuto: 2,
      },
      {
        nombre: 'Gateway MQTT Principal',
        tipo: TipoDispositivo.GATEWAY_MQTT,
        tanque: 'Servidor central',
        tanqueId: 0,
        zona: 'Todas las zonas',
        ip: '192.168.1.1',
        version: 'v3.0.1',
        senal: 100,
        bateria: 100,
        lecturasPorMinuto: 24,
      },
    ];

    for (const d of dispositivosDemo) {
      const existe = await this.dispositivoRepo.findOne({
        where: { nombre: d.nombre }
      });
      if (!existe) {
        await this.dispositivoRepo.save(
          this.dispositivoRepo.create(d)
        );
      }
    }
  }

  conectarMQTT(): void {
    const broker = this.configService.get<string>('MQTT_BROKER', 'mqtt://localhost');
    const puerto = this.configService.get<number>('MQTT_PORT', 1883);

    this.logger.log(`Conectando al broker MQTT: ${broker}:${puerto}`);

    this.mqttClient = mqtt.connect(`${broker}:${puerto}`, {
      username: this.configService.get<string>('MQTT_USERNAME'),
      password: this.configService.get<string>('MQTT_PASSWORD'),
      reconnectPeriod: 5000,
    });

    this.mqttClient.on('connect', () => {
      this.mqttConectado = true;
      this.logger.log('Conectado al broker MQTT');
      this.mqttClient!.subscribe('aquamonitor/sensores/#');
      this.mqttClient!.subscribe('aquamonitor/dispositivos/#');
    });

    this.mqttClient.on('message', async (topic: string, payload: Buffer) => {
      await this.procesarMensajeMQTT(topic, payload);
    });

    this.mqttClient.on('error', (error) => {
      this.mqttConectado = false;
      this.logger.error(`Error MQTT: ${(error as Error).message}`);
    });

    this.mqttClient.on('disconnect', () => {
      this.mqttConectado = false;
      this.logger.warn('Desconectado del broker MQTT');
    });
  }

  async procesarMensajeMQTT(topic: string, payload: Buffer): Promise<void> {
    try {
      const data = JSON.parse(payload.toString());
      if (topic.includes('sensores/nivel')) {
        await this.procesarLecturaNivel(data);
      }
      if (topic.includes('sensores/ph')) {
        await this.procesarLecturaPH(data);
      }
      if (topic.includes('dispositivos') && topic.includes('status')) {
        await this.actualizarEstadoDispositivo(data);
      }
    } catch (error) {
      this.logger.error(`Error procesando mensaje MQTT: ${(error as Error).message}`);
    }
  }

  async procesarLecturaNivel(data: LecturaMqttDto): Promise<void> {
    const tanque = await this.tanquesService.findOne(data.tanqueId);

    await this.lecturaRepo.save(this.lecturaRepo.create({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      tipo: TipoLectura.NIVEL,
      valor: data.nivel!,
      unidad: '%',
      dispositivoId: data.dispositivoId,
    }));

    await this.tanquesService.actualizarLectura(data.tanqueId, {
      nivelActual: data.nivel!,
    });

    const alertas = await this.alertasService.verificarUmbrales({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      nivel: data.nivel,
    });

    // Emitir via WebSocket al frontend Angular
    this.wsGateway.emitirLecturaNivel({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      nivel: data.nivel!,
      estado: data.nivel! < 25 ? 'critico' : data.nivel! < 50 ? 'minimo' : 'optimo',
      timestamp: new Date(),
    });

    // Emitir actualizacion del dashboard
    this.wsGateway.emitirActualizacionDashboard({
      tipo: 'nivel',
      tanqueId: data.tanqueId,
      timestamp: new Date(),
    });
  }

  async procesarLecturaPH(data: LecturaMqttDto): Promise<void> {
    const tanque = await this.tanquesService.findOne(data.tanqueId);

    await this.lecturaRepo.save(this.lecturaRepo.create({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      tipo: TipoLectura.PH,
      valor: data.ph!,
      unidad: 'pH',
      dispositivoId: data.dispositivoId,
    }));

    await this.tanquesService.actualizarLectura(data.tanqueId, {
      nivelActual: tanque.nivelActual,
      ph: data.ph,
    });

    await this.alertasService.verificarUmbrales({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      ph: data.ph,
    });

    // Emitir via WebSocket al frontend Angular
    this.wsGateway.emitirLecturaPH({
      tanqueId: data.tanqueId,
      tanqueNombre: tanque.nombre,
      zona: tanque.zona,
      ph: data.ph!,
      timestamp: new Date(),
    });
  }

  async actualizarEstadoDispositivo(data: any): Promise<void> {
    const dispositivo = await this.dispositivoRepo.findOne({
      where: { ip: data.ip }
    });

    if (dispositivo) {
      dispositivo.estado = data.estado || EstadoDispositivo.ONLINE;
      dispositivo.senal = data.senal || dispositivo.senal;
      dispositivo.bateria = data.bateria || dispositivo.bateria;
      dispositivo.ultimaConexion = new Date();
      await this.dispositivoRepo.save(dispositivo);

      // Emitir via WebSocket
      this.wsGateway.emitirEstadoDispositivo({
        dispositivoId: data.ip,
        estado: dispositivo.estado,
        timestamp: new Date(),
      });
    }
  }

  async simularLectura(dto: LecturaMqttDto): Promise<{ mensaje: string }> {
    if (dto.nivel !== undefined) {
      await this.procesarLecturaNivel(dto);
    }
    if (dto.ph !== undefined) {
      await this.procesarLecturaPH(dto);
    }
    return { mensaje: 'Lectura simulada procesada correctamente' };
  }

  async findAllDispositivos(): Promise<Dispositivo[]> {
    return this.dispositivoRepo.find({
      order: { fechaRegistro: 'ASC' }
    });
  }

  async findAllLecturas(limite: number = 50): Promise<Lectura[]> {
    return this.lecturaRepo.find({
      order: { fechaLectura: 'DESC' },
      take: limite,
    });
  }

  async findLecturasByTanque(
    tanqueId: number,
    limite: number = 20
  ): Promise<Lectura[]> {
    return this.lecturaRepo.find({
      where: { tanqueId },
      order: { fechaLectura: 'DESC' },
      take: limite,
    });
  }

  getEstadoMQTT(): { conectado: boolean; mensaje: string } {
    return {
      conectado: this.mqttConectado,
      mensaje: this.mqttConectado
        ? 'Broker MQTT conectado'
        : 'Broker MQTT no disponible — modo simulacion activo',
    };
  }

  publicarComando(dispositivoId: string, accion: string): void {
    if (this.mqttClient && this.mqttConectado) {
      const topic = `aquamonitor/dispositivos/${dispositivoId}/comando`;
      const payload = JSON.stringify({ accion, timestamp: new Date() });
      this.mqttClient.publish(topic, payload);
    } else {
      this.logger.warn('No se puede enviar comando — MQTT no conectado');
    }
  }
}