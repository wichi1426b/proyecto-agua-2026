import {
  Injectable, Logger, OnModuleInit, OnModuleDestroy, NotFoundException, ConflictException
} from '@nestjs/common';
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
import {
  CrearDispositivoDto, ActualizarDispositivoDto
} from './dto/guardar-dispositivo.dto';

@Injectable()
export class IotService implements OnModuleInit, OnModuleDestroy {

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

  private temporizadorPrueba: NodeJS.Timeout | null = null;
  private ultimosValoresPrueba = new Map<number, number>();

  onModuleInit() {
    this.logger.log('Modulo IoT iniciado — MQTT pendiente de configuracion');
    this.inicializarDispositivosDemo();
    // Cada 10 s los dispositivos marcados como "prueba" envian una lectura ficticia
    this.temporizadorPrueba = setInterval(
      () => this.generarLecturasPrueba().catch(() => undefined), 10000,
    );
    this.temporizadorPrueba.unref?.();
  }

  onModuleDestroy() {
    if (this.temporizadorPrueba) clearInterval(this.temporizadorPrueba);
  }

  /**
   * Lecturas FICTICIAS para demostrar el sistema mientras el prototipo
   * Arduino aun no esta instalado en su tanque. Los valores varian poco y
   * se mantienen en rango normal (nivel 55-90 %, pH 6.9-7.6) para no llenar
   * el sistema de alertas. Se identifican con dispositivoId "PRUEBA-<id>".
   */
  async generarLecturasPrueba(): Promise<void> {
    // Las lecturas ficticias solo sirven para mostrar datos recientes: se
    // conserva la ultima hora y se borra lo anterior para que la tabla no crezca sin fin.
    await this.lecturaRepo.createQueryBuilder().delete()
      .where("dispositivoId LIKE 'PRUEBA-%' AND fechaLectura < :limite", { limite: new Date(Date.now() - 60 * 60 * 1000) })
      .execute();
    const pruebas = await this.dispositivoRepo.find({ where: { esPrueba: true } });
    for (const d of pruebas) {
      if (d.tipo === TipoDispositivo.GATEWAY_MQTT || !d.tanqueId) continue;
      try {
        const tanque = await this.tanquesService.findOne(d.tanqueId);
        const previo = this.ultimosValoresPrueba.get(d.id);
        const marca = `PRUEBA-${d.id}`;
        // Rango de las lecturas segun el perfil del dispositivo de prueba
        const perfil = d.perfilPrueba || 'normal';
        const rangoNivel: Record<string, [number, number]> = { normal: [55, 90], bajo: [30, 45], critico: [8, 20] };
        const rangoPh: Record<string, [number, number]> = { normal: [6.9, 7.6], bajo: [6.6, 6.9], critico: [5.4, 6.2] };
        if (d.tipo === TipoDispositivo.ARDUINO_NIVEL) {
          const [min, max] = rangoNivel[perfil] ?? rangoNivel['normal'];
          const base = previo ?? (tanque.nivelActual >= min && tanque.nivelActual <= max ? tanque.nivelActual : (min + max) / 2);
          const nivel = Math.round(Math.min(max, Math.max(min, base + (Math.random() * 4 - 2))) * 10) / 10;
          this.ultimosValoresPrueba.set(d.id, nivel);
          await this.procesarLecturaNivel({ tanqueId: d.tanqueId, nivel, dispositivoId: marca } as LecturaMqttDto);
        } else {
          const [min, max] = rangoPh[perfil] ?? rangoPh['normal'];
          const base = previo ?? (min + max) / 2;
          const ph = Math.round(Math.min(max, Math.max(min, base + (Math.random() * 0.2 - 0.1))) * 100) / 100;
          this.ultimosValoresPrueba.set(d.id, ph);
          await this.procesarLecturaPH({ tanqueId: d.tanqueId, ph, dispositivoId: marca } as LecturaMqttDto);
        }
        d.estado = EstadoDispositivo.ONLINE;
        d.ultimaConexion = new Date();
        d.lecturasPorMinuto = 6;
        d.senal = 95;
        d.bateria = 100;
        await this.dispositivoRepo.save(d);
      } catch (e) {
        this.logger.warn(`Dispositivo de prueba #${d.id}: ${(e as Error).message}`);
      }
    }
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

    // Solo se siembra con la tabla vacia: si el administrador borra un
    // dispositivo, no debe reaparecer al reiniciar el servidor.
    if ((await this.dispositivoRepo.count()) > 0) return;
    for (const d of dispositivosDemo) {
      await this.dispositivoRepo.save(this.dispositivoRepo.create(d));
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

  async crearDispositivo(dto: CrearDispositivoDto): Promise<Dispositivo> {
    await this.verificarNombreLibre(dto.nombre);
    const vinculo = await this.resolverTanque(dto.tanqueId, dto.zona, dto.tipo);
    const dispositivo = this.dispositivoRepo.create({
      nombre: dto.nombre.trim(),
      tipo: dto.tipo,
      ...vinculo,
      ip: dto.ip || null,
      version: dto.version || null,
      estado: dto.estado ?? EstadoDispositivo.OFFLINE,
      esPrueba: dto.esPrueba ?? false,
      perfilPrueba: dto.perfilPrueba ?? 'normal',
    } as Partial<Dispositivo>);
    return this.dispositivoRepo.save(dispositivo);
  }

  async actualizarDispositivo(
    id: number, dto: ActualizarDispositivoDto
  ): Promise<Dispositivo> {
    const dispositivo = await this.dispositivoRepo.findOne({ where: { id } });
    if (!dispositivo) {
      throw new NotFoundException(`Dispositivo #${id} no encontrado`);
    }
    if (dto.nombre !== undefined && dto.nombre.trim() !== dispositivo.nombre) {
      await this.verificarNombreLibre(dto.nombre, id);
    }
    if (dto.tanqueId !== undefined || dto.zona !== undefined) {
      const vinculo = await this.resolverTanque(
        dto.tanqueId ?? dispositivo.tanqueId, dto.zona,
        dto.tipo ?? dispositivo.tipo,
      );
      Object.assign(dispositivo, vinculo);
    }
    if (dto.nombre !== undefined) dispositivo.nombre = dto.nombre.trim();
    if (dto.tipo !== undefined) dispositivo.tipo = dto.tipo;
    if (dto.ip !== undefined) dispositivo.ip = dto.ip || (null as any);
    if (dto.version !== undefined) dispositivo.version = dto.version || (null as any);
    if (dto.estado !== undefined) dispositivo.estado = dto.estado;
    if (dto.esPrueba !== undefined) dispositivo.esPrueba = dto.esPrueba;
    if (dto.perfilPrueba !== undefined) dispositivo.perfilPrueba = dto.perfilPrueba;
    return this.dispositivoRepo.save(dispositivo);
  }

  async eliminarDispositivo(id: number): Promise<{ mensaje: string }> {
    const dispositivo = await this.dispositivoRepo.findOne({ where: { id } });
    if (!dispositivo) {
      throw new NotFoundException(`Dispositivo #${id} no encontrado`);
    }
    await this.dispositivoRepo.remove(dispositivo);
    return { mensaje: 'Dispositivo eliminado correctamente' };
  }

  private async verificarNombreLibre(nombre: string, exceptoId?: number) {
    const otro = await this.dispositivoRepo.findOne({
      where: { nombre: nombre.trim() }
    });
    if (otro && otro.id !== exceptoId) {
      throw new ConflictException(`Ya existe un dispositivo llamado "${nombre.trim()}"`);
    }
  }

  // Un dispositivo apunta a un tanque real (por id); el nombre y la zona
  // se copian del tanque para que el listado no dependa de otra consulta.
  private async resolverTanque(
    tanqueId: number | undefined | null,
    zona: string | undefined,
    tipo: TipoDispositivo,
  ): Promise<{ tanque: string; tanqueId: number; zona: string }> {
    if (tanqueId) {
      const t = await this.tanquesService.findOne(tanqueId);
      return { tanque: t.nombre, tanqueId: t.id, zona: t.zona };
    }
    if (tipo === TipoDispositivo.GATEWAY_MQTT) {
      return { tanque: 'Servidor central', tanqueId: 0, zona: zona || 'Todas las zonas' };
    }
    throw new ConflictException('Elige el tanque que vigila este dispositivo');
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