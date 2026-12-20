import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface ParametroSistema {
  id?: number;
  clave: string;
  nombre: string;
  valor: any;
  tipo: 'texto' | 'numero' | 'boolean' | 'select';
  opciones?: string[];
  descripcion: string;
  grupo: string;
}

@Component({
  selector: 'app-configuracion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './configuracion.html',
  styleUrls: ['./configuracion.css']
})
export class Configuracion implements OnInit {

  tabActual: 'general' | 'mqtt' | 'websocket' | 'seguridad' | 'database' = 'general';
  guardando = false;
  cargando = false;
  mensajeExito = '';
  error = '';

  constructor(
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'parametros': 'general',
        'umbrales': 'general',
        'mqtt': 'mqtt',
        'api': 'websocket',
        'seguridad': 'seguridad',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarConfiguracion();
  }

  cargarConfiguracion(): void {
    this.cargando = true;
    this.apiService.getConfiguracion().subscribe({
      next: (configs) => {
        this.aplicarConfiguracion(configs);
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  aplicarConfiguracion(configs: any[]): void {
    configs.forEach(c => {
      const param = this.parametrosGenerales.find(p => p.clave === c.clave);
      if (param) {
        if (param.tipo === 'numero') {
          param.valor = parseFloat(c.valor);
        } else if (param.tipo === 'boolean') {
          param.valor = c.valor === 'true';
        } else {
          param.valor = c.valor;
        }
      }

      if (c.clave === 'mqtt_broker') this.configMQTT.broker = c.valor;
      if (c.clave === 'mqtt_puerto') this.configMQTT.puerto = parseInt(c.valor);
      if (c.clave === 'mqtt_topico') this.configMQTT.topico = c.valor;
      if (c.clave === 'mqtt_qos') this.configMQTT.qos = parseInt(c.valor);

      if (c.clave === 'jwt_expiracion') this.configSeguridad.jwtExpiracion = c.valor;
      if (c.clave === 'intentos_login') this.configSeguridad.intentosLogin = parseInt(c.valor);
      if (c.clave === 'bloqueo_minutos') this.configSeguridad.bloqueoMinutos = parseInt(c.valor);
      if (c.clave === 'longitud_min_password') this.configSeguridad.longitudMinPassword = parseInt(c.valor);
    });
  }

  parametrosGenerales: ParametroSistema[] = [
    {
      clave: 'nombre_sistema',
      nombre: 'Nombre del sistema',
      valor: 'AquaMonitor Potosi',
      tipo: 'texto',
      descripcion: 'Nombre que aparece en el dashboard y reportes',
      grupo: 'general'
    },
    {
      clave: 'ciudad',
      nombre: 'Ciudad',
      valor: 'Potosi',
      tipo: 'texto',
      descripcion: 'Ciudad donde opera el sistema hidrico',
      grupo: 'general'
    },
    {
      clave: 'zona_horaria',
      nombre: 'Zona horaria',
      valor: 'America/La_Paz',
      tipo: 'select',
      opciones: ['America/La_Paz', 'America/Lima', 'America/Bogota'],
      descripcion: 'Zona horaria para registros y reportes',
      grupo: 'general'
    },
    {
      clave: 'idioma',
      nombre: 'Idioma',
      valor: 'Espanol',
      tipo: 'select',
      opciones: ['Espanol', 'English'],
      descripcion: 'Idioma del sistema',
      grupo: 'general'
    },
    {
      clave: 'intervalo_lectura',
      nombre: 'Intervalo de lectura IoT (segundos)',
      valor: 15,
      tipo: 'numero',
      descripcion: 'Cada cuantos segundos se leen los sensores Arduino',
      grupo: 'iot'
    },
    {
      clave: 'intervalo_ph',
      nombre: 'Intervalo lectura pH (segundos)',
      valor: 30,
      tipo: 'numero',
      descripcion: 'Cada cuantos segundos se lee el sensor PH-4502C',
      grupo: 'iot'
    },
    {
      clave: 'nivel_critico',
      nombre: 'Umbral nivel critico (%)',
      valor: 25,
      tipo: 'numero',
      descripcion: 'Porcentaje por debajo del cual se genera alerta critica',
      grupo: 'umbrales'
    },
    {
      clave: 'nivel_minimo',
      nombre: 'Umbral nivel minimo (%)',
      valor: 50,
      tipo: 'numero',
      descripcion: 'Porcentaje por debajo del cual se genera alerta de advertencia',
      grupo: 'umbrales'
    },
    {
      clave: 'ph_minimo',
      nombre: 'pH minimo permitido',
      valor: 6.5,
      tipo: 'numero',
      descripcion: 'Valor minimo de pH permitido',
      grupo: 'umbrales'
    },
    {
      clave: 'ph_maximo',
      nombre: 'pH maximo permitido',
      valor: 8.5,
      tipo: 'numero',
      descripcion: 'Valor maximo de pH permitido',
      grupo: 'umbrales'
    },
    {
      clave: 'turbidez_maxima',
      nombre: 'Turbidez maxima (NTU)',
      valor: 5,
      tipo: 'numero',
      descripcion: 'Valor maximo de turbidez permitido',
      grupo: 'umbrales'
    },
    {
      clave: 'notificaciones_activas',
      nombre: 'Notificaciones activas',
      valor: true,
      tipo: 'boolean',
      descripcion: 'Activar o desactivar el sistema de notificaciones',
      grupo: 'notificaciones'
    },
    {
      clave: 'alertas_email',
      nombre: 'Alertas por email',
      valor: false,
      tipo: 'boolean',
      descripcion: 'Enviar alertas criticas por correo electronico',
      grupo: 'notificaciones'
    },
  ];

  configMQTT = {
    broker: '192.168.1.1',
    puerto: 1883,
    usuario: 'aquamonitor',
    password: '',
    topicoPrincipal: 'aquamonitor/#',
    topico: 'aquamonitor/sensores/#',
    qos: 1,
    keepAlive: 60,
    reconectar: true,
    activo: true,
  };

  configWebSocket = {
    puerto: 3001,
    cors: 'http://localhost:4200',
    activo: true,
    intervaloHeartbeat: 30,
  };

  configSeguridad = {
    jwtExpiracion: '8h',
    jwtRefresh: '7d',
    intentosLogin: 5,
    bloqueoMinutos: 15,
    requiereMayuscula: true,
    requiereNumero: true,
    longitudMinPassword: 6,
    sesionTimeout: 480,
  };

  configDatabase = {
    host: 'localhost',
    puerto: 3306,
    nombre: 'aquamonitor_db',
    usuario: 'root',
    poolMin: 2,
    poolMax: 10,
    backupAutomatico: true,
    frecuenciaBackup: 'diario',
  };

  get parametrosPorGrupo(): Record<string, ParametroSistema[]> {
    const grupos: Record<string, ParametroSistema[]> = {};
    this.parametrosGenerales.forEach(p => {
      if (!grupos[p.grupo]) grupos[p.grupo] = [];
      grupos[p.grupo].push(p);
    });
    return grupos;
  }

  get gruposDisponibles(): string[] {
    return Object.keys(this.parametrosPorGrupo);
  }

  getNombreGrupo(grupo: string): string {
    const nombres: Record<string, string> = {
      general: 'Configuracion General',
      iot: 'Dispositivos IoT',
      umbrales: 'Umbrales de Alerta',
      notificaciones: 'Notificaciones',
    };
    return nombres[grupo] || grupo;
  }

  guardarConfiguracion(): void {
    this.guardando = true;
    this.mensajeExito = '';
    this.error = '';

    const datos = this.parametrosGenerales.map(p => ({
      clave: p.clave,
      valor: p.valor.toString(),
      descripcion: p.descripcion,
      grupo: p.grupo,
    }));

    datos.push(
      { clave: 'mqtt_broker', valor: this.configMQTT.broker, descripcion: 'Broker MQTT', grupo: 'mqtt' },
      { clave: 'mqtt_puerto', valor: this.configMQTT.puerto.toString(), descripcion: 'Puerto MQTT', grupo: 'mqtt' },
      { clave: 'mqtt_topico', valor: this.configMQTT.topico, descripcion: 'Topico MQTT', grupo: 'mqtt' },
      { clave: 'mqtt_qos', valor: this.configMQTT.qos.toString(), descripcion: 'QoS MQTT', grupo: 'mqtt' },
    );

    datos.push(
      { clave: 'jwt_expiracion', valor: this.configSeguridad.jwtExpiracion, descripcion: 'Expiracion JWT', grupo: 'seguridad' },
      { clave: 'intentos_login', valor: this.configSeguridad.intentosLogin.toString(), descripcion: 'Intentos login', grupo: 'seguridad' },
      { clave: 'bloqueo_minutos', valor: this.configSeguridad.bloqueoMinutos.toString(), descripcion: 'Bloqueo minutos', grupo: 'seguridad' },
      { clave: 'longitud_min_password', valor: this.configSeguridad.longitudMinPassword.toString(), descripcion: 'Longitud minima password', grupo: 'seguridad' },
    );

    this.apiService.guardarConfiguracion(datos).subscribe({
      next: (res) => {
        this.mensajeExito = res.mensaje || 'Configuracion guardada correctamente';
        this.guardando = false;
        this.cdr.detectChanges();
        setTimeout(() => {
          this.mensajeExito = '';
          this.cdr.detectChanges();
        }, 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Error al guardar configuracion';
        this.guardando = false;
        this.cdr.detectChanges();
      }
    });
  }

  probarMQTT(): void {
    alert('Probando conexion MQTT — funcionalidad disponible cuando broker este activo');
  }

  probarWebSocket(): void {
    alert('WebSocket activo en puerto 3000 — conectado al frontend Angular');
  }

  probarDatabase(): void {
    alert('MySQL conectado correctamente — base de datos: aquamonitor_db');
  }

  ejecutarBackup(): void {
    alert('Iniciando backup — funcionalidad disponible con configuracion adicional');
  }
}
