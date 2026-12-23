import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Configuracion } from './entities/configuracion.entity';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';

@Injectable()
export class ConfiguracionService {

  constructor(
    @InjectRepository(Configuracion)
    private configRepo: Repository<Configuracion>,
  ) {}

  private cache = new Map<string, { valor: string | null; hasta: number }>();

  /** Valor de un parametro (con cache de 30 s para no consultar la BD en cada lectura) */
  async valor(clave: string, defecto: string): Promise<string> {
    const hit = this.cache.get(clave);
    if (hit && hit.hasta > Date.now()) return hit.valor ?? defecto;
    let valor: string | null = null;
    try { valor = await this.findByClave(clave); } catch { /* usa el defecto */ }
    this.cache.set(clave, { valor, hasta: Date.now() + 30_000 });
    return valor ?? defecto;
  }

  async numero(clave: string, defecto: number): Promise<number> {
    const n = parseFloat(await this.valor(clave, String(defecto)));
    return Number.isFinite(n) ? n : defecto;
  }

  async activo(clave: string, defecto = true): Promise<boolean> {
    return (await this.valor(clave, String(defecto))) === 'true';
  }

  /** Datos que cualquier usuario con sesion puede ver (nombre, ciudad, sonido) */
  async publica() {
    return {
      nombreSistema: await this.valor('nombre_sistema', 'AquaMonitor'),
      ciudad: await this.valor('ciudad', 'Potosi'),
      sonidoAlertas: await this.activo('alertas_sonido', true),
    };
  }

  async findAll(): Promise<Configuracion[]> {
    return this.configRepo.find({
      order: { grupo: 'ASC', clave: 'ASC' }
    });
  }

  async findByGrupo(grupo: string): Promise<Configuracion[]> {
    return this.configRepo.find({
      where: { grupo },
      order: { clave: 'ASC' }
    });
  }

  async findByClave(clave: string): Promise<string | null> {
    const config = await this.configRepo.findOne({ where: { clave } });
    return config ? config.valor : null;
  }

  async upsert(dto: ActualizarConfiguracionDto): Promise<Configuracion> {
    let config = await this.configRepo.findOne({
      where: { clave: dto.clave }
    });

    if (config) {
      config.valor = dto.valor;
      if (dto.descripcion) config.descripcion = dto.descripcion;
      if (dto.grupo) config.grupo = dto.grupo;
    } else {
      config = this.configRepo.create(dto);
    }

    const guardada = await this.configRepo.save(config);
    this.cache.clear();
    return guardada;
  }

  async upsertMultiple(
    configs: ActualizarConfiguracionDto[]
  ): Promise<{ mensaje: string; total: number }> {
    for (const dto of configs) {
      await this.upsert(dto);
    }
    return {
      mensaje: 'Configuracion guardada correctamente',
      total: configs.length,
    };
  }

  async inicializarConfiguracion(): Promise<void> {
    const configInicial = [
      // General
      { clave: 'nombre_sistema', valor: 'AquaMonitor Potosi', grupo: 'general', descripcion: 'Nombre del sistema' },
      { clave: 'ciudad', valor: 'Potosi', grupo: 'general', descripcion: 'Ciudad' },
      { clave: 'zona_horaria', valor: 'America/La_Paz', grupo: 'general', descripcion: 'Zona horaria' },
      { clave: 'idioma', valor: 'Espanol', grupo: 'general', descripcion: 'Idioma del sistema' },
      // IoT
      { clave: 'intervalo_lectura', valor: '15', grupo: 'iot', descripcion: 'Intervalo de lectura IoT en segundos' },
      { clave: 'intervalo_ph', valor: '30', grupo: 'iot', descripcion: 'Intervalo lectura pH en segundos' },
      // Umbrales
      { clave: 'nivel_critico', valor: '25', grupo: 'umbrales', descripcion: 'Umbral nivel critico en porcentaje — ISO 24512' },
      { clave: 'nivel_minimo', valor: '50', grupo: 'umbrales', descripcion: 'Umbral nivel minimo en porcentaje' },
      { clave: 'ph_minimo', valor: '6.5', grupo: 'umbrales', descripcion: 'pH minimo permitido — DS 24176' },
      { clave: 'ph_maximo', valor: '8.5', grupo: 'umbrales', descripcion: 'pH maximo permitido — DS 24176' },
      { clave: 'turbidez_maxima', valor: '5', grupo: 'umbrales', descripcion: 'Turbidez maxima en NTU — DS 24176' },
      // Notificaciones
      { clave: 'notificaciones_activas', valor: 'true', grupo: 'notificaciones', descripcion: 'Activar notificaciones' },
      { clave: 'alertas_email', valor: 'false', grupo: 'notificaciones', descripcion: 'Enviar alertas criticas por correo al administrador' },
      { clave: 'email_alertas', valor: '', grupo: 'notificaciones', descripcion: 'Correo que recibe las alertas criticas' },
      { clave: 'alertas_sonido', valor: 'true', grupo: 'notificaciones', descripcion: 'Sonido en el navegador cuando llega una alerta nueva' },
      { clave: 'contacto_atencion', valor: '', grupo: 'notificaciones', descripcion: 'Telefono o correo al que llaman los clientes si el personal no llega' },
      { clave: 'alertas_silencio_horas', valor: '24', grupo: 'notificaciones', descripcion: 'Horas sin repetir una alerta ya atendida mientras el problema siga' },
      // MQTT
      { clave: 'mqtt_broker', valor: '192.168.1.1', grupo: 'mqtt', descripcion: 'Direccion del broker MQTT' },
      { clave: 'mqtt_puerto', valor: '1883', grupo: 'mqtt', descripcion: 'Puerto MQTT' },
      { clave: 'mqtt_topico', valor: 'aquamonitor/#', grupo: 'mqtt', descripcion: 'Topico principal MQTT' },
      { clave: 'mqtt_qos', valor: '1', grupo: 'mqtt', descripcion: 'Nivel QoS MQTT' },
      // Seguridad
      { clave: 'jwt_expiracion', valor: '8h', grupo: 'seguridad', descripcion: 'Expiracion del token JWT' },
      { clave: 'intentos_login', valor: '5', grupo: 'seguridad', descripcion: 'Intentos de login permitidos' },
      { clave: 'bloqueo_minutos', valor: '15', grupo: 'seguridad', descripcion: 'Minutos de bloqueo por intentos fallidos' },
      { clave: 'longitud_min_password', valor: '8', grupo: 'seguridad', descripcion: 'Longitud minima de contrasena' },
    ];

    // Solo se crean los parametros que faltan: nunca se pisan los ya editados
    const existentes = new Set((await this.configRepo.find()).map(c => c.clave));
    let nuevos = 0;
    for (const c of configInicial) {
      if (existentes.has(c.clave)) continue;
      await this.configRepo.save(this.configRepo.create(c));
      nuevos++;
    }
    if (nuevos) console.log(`Configuracion inicial: ${nuevos} parametros creados`);
  }
}