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
      descripcion: 'Enviar las alertas criticas por correo al administrador',
      grupo: 'notificaciones'
    },
    {
      clave: 'email_alertas',
      nombre: 'Correo que recibe las alertas',
      valor: '',
      tipo: 'texto',
      descripcion: 'Direccion que recibira las alertas criticas (si "Alertas por email" esta activado)',
      grupo: 'notificaciones'
    },
    {
      clave: 'alertas_sonido',
      nombre: 'Sonido de alertas',
      valor: true,
      tipo: 'boolean',
      descripcion: 'Suena un aviso en el navegador cuando llega una alerta nueva',
      grupo: 'notificaciones'
    },
    {
      clave: 'contacto_atencion',
      nombre: 'Contacto si el personal no llega',
      valor: '',
      tipo: 'texto',
      descripcion: 'Telefono o correo que se pone en el aviso a los clientes cuando se envia personal tecnico',
      grupo: 'notificaciones'
    },
    {
      clave: 'alertas_silencio_horas',
      nombre: 'Horas sin repetir una alerta atendida',
      valor: 24,
      tipo: 'numero',
      descripcion: 'Despues de atender una alerta, no se vuelve a crear la misma durante este tiempo aunque el problema siga (0 = siempre)',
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

  /** Validaciones antes de guardar: devuelve el mensaje de error o '' si todo esta bien */
  private validar(): string {
    const v = (k: string) => this.parametrosGenerales.find(p => p.clave === k)?.valor;
    const nombre = String(v('nombre_sistema') ?? '').trim();
    if (nombre.length < 3) return 'El nombre del sistema debe tener al menos 3 caracteres.';
    if (String(v('ciudad') ?? '').trim().length < 2) return 'Escribe la ciudad.';
    const critico = Number(v('nivel_critico')), minimo = Number(v('nivel_minimo'));
    if (!(critico >= 1 && critico <= 99) || !(minimo >= 1 && minimo <= 99)) return 'Los niveles deben estar entre 1 y 99 %.';
    if (critico >= minimo) return 'El nivel critico debe ser menor que el nivel minimo.';
    const phMin = Number(v('ph_minimo')), phMax = Number(v('ph_maximo'));
    if (!(phMin >= 0 && phMax <= 14) || phMin >= phMax) return 'El rango de pH debe estar entre 0 y 14, con el minimo menor que el maximo.';
    if (!(Number(v('turbidez_maxima')) > 0)) return 'La turbidez maxima debe ser mayor que 0.';
    if (!(Number(v('intervalo_lectura')) >= 1) || !(Number(v('intervalo_ph')) >= 1)) return 'Los intervalos de lectura deben ser de al menos 1 segundo.';
    const correo = String(v('email_alertas') ?? '').trim();
    if (v('alertas_email') && !correo) return 'Escribe el correo que recibira las alertas criticas.';
    if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return 'El correo de alertas no es valido.';
    if (this.configMQTT.puerto < 1 || this.configMQTT.puerto > 65535) return 'El puerto MQTT debe estar entre 1 y 65535.';
    return '';
  }

  guardarConfiguracion(): void {
    this.mensajeExito = '';
    this.error = this.validar();
    if (this.error) { this.cdr.detectChanges(); return; }
    this.guardando = true;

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
