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

    return this.configRepo.save(config);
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
    const count = await this.configRepo.count();
    if (count > 0) return;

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
      { clave: 'alertas_email', valor: 'false', grupo: 'notificaciones', descripcion: 'Enviar alertas por email' },
      // MQTT
      { clave: 'mqtt_broker', valor: '192.168.1.1', grupo: 'mqtt', descripcion: 'Direccion del broker MQTT' },
      { clave: 'mqtt_puerto', valor: '1883', grupo: 'mqtt', descripcion: 'Puerto MQTT' },
      { clave: 'mqtt_topico', valor: 'aquamonitor/#', grupo: 'mqtt', descripcion: 'Topico principal MQTT' },
      { clave: 'mqtt_qos', valor: '1', grupo: 'mqtt', descripcion: 'Nivel QoS MQTT' },
      // Seguridad
      { clave: 'jwt_expiracion', valor: '8h', grupo: 'seguridad', descripcion: 'Expiracion del token JWT' },
      { clave: 'intentos_login', valor: '5', grupo: 'seguridad', descripcion: 'Intentos de login permitidos' },
      { clave: 'bloqueo_minutos', valor: '15', grupo: 'seguridad', descripcion: 'Minutos de bloqueo por intentos fallidos' },
      { clave: 'longitud_min_password', valor: '6', grupo: 'seguridad', descripcion: 'Longitud minima de contrasena' },
    ];

    for (const c of configInicial) {
      await this.configRepo.save(this.configRepo.create(c));
    }

    console.log('Configuracion inicial creada');
  }
}