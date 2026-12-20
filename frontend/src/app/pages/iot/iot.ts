import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { WebsocketService } from '../../shared/services/websocket';

interface DispositivoIoT {
  id: number;
  nombre: string;
  tipo: 'arduino_nivel' | 'arduino_ph' | 'gateway_mqtt';
  tanque: string;
  tanqueId: number;
  zona: string;
  estado: 'online' | 'offline' | 'error';
  ultimaConexion: string;
  senal: number;
  bateria: number;
  version: string;
  ip: string;
  protocolo: string;
  lecturas: number;
}

interface LogDispositivo {
  id: number;
  dispositivo: string;
  tipo: 'info' | 'warning' | 'error' | 'conexion';
  mensaje: string;
  fecha: string;
  hora: string;
}

interface ConfigMQTT {
  broker: string;
  puerto: number;
  usuario: string;
  password: string;
  topicoPrincipal: string;
  topico: string;
  qos: number;
  keepAlive: number;
  reconectar: boolean;
  activo: boolean;
}

@Component({
  selector: 'app-iot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './iot.html',
  styleUrls: ['./iot.css']
})
export class Iot implements OnInit, OnDestroy {

  tabActual: 'dispositivos' | 'mqtt' | 'logs' | 'arduino' = 'dispositivos';
  filtroEstado: 'todos' | 'online' | 'offline' | 'error' = 'todos';
  filtroTipo: 'todos' | 'arduino_nivel' | 'arduino_ph' | 'gateway_mqtt' = 'todos';
  busqueda = '';
  cargando = false;
  estadoMQTT = { conectado: false, mensaje: 'Verificando...' };
  arduinoConectado = false;
  ultimaLecturaArduino = '';
  private suscripciones: Subscription[] = [];

  dispositivos: DispositivoIoT[] = [];
  logs: LogDispositivo[] = [];

  configMQTT: ConfigMQTT = {
    broker: 'mqtt://192.168.1.1',
    puerto: 1883,
    usuario: 'aquamonitor',
    password: '••••••••',
    topicoPrincipal: 'aquamonitor/#',
    topico: 'aquamonitor/sensores/#',
    qos: 1,
    keepAlive: 60,
    reconectar: true,
    activo: true,
  };

  topicos = [
    {
      topico: 'aquamonitor/sensores/nivel/{tanque_id}',
      descripcion: 'Nivel del tanque en porcentaje',
      ejemplo: '{ "nivel": 82, "tanque_id": 1 }'
    },
    {
      topico: 'aquamonitor/sensores/ph/{tanque_id}',
      descripcion: 'Valor de pH del agua',
      ejemplo: '{ "ph": 7.2, "tanque_id": 1 }'
    },
    {
      topico: 'aquamonitor/dispositivos/{device_id}/status',
      descripcion: 'Estado del dispositivo Arduino',
      ejemplo: '{ "estado": "online", "bateria": 85 }'
    },
    {
      topico: 'aquamonitor/alertas/{zona}',
      descripcion: 'Alertas automaticas generadas por los sensores',
      ejemplo: '{ "tipo": "critico", "mensaje": "Nivel bajo" }'
    },
  ];

  codigoNivel = `// Arduino Uno — HC-SR04 — Serial USB COM3
// Conexion: TRIG=Pin2, ECHO=Pin3, LCD I2C

#include <Wire.h>
#include <LiquidCrystal_I2C.h>

#define trigPin 2
#define echoPin 3
LiquidCrystal_I2C lcd(0x27, 16, 2);
const float ALTURA_TANQUE = 30.0; // cm

void loop() {
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH);
  int distance = duration * 0.034 / 2;

  float nivelCm = ALTURA_TANQUE - distance;
  float pct = (nivelCm / ALTURA_TANQUE) * 100.0;

  // Enviar JSON a NestJS via USB Serial
  Serial.print("{\\"tanqueId\\":1,");
  Serial.print("\\"nivel\\":");
  Serial.print(pct, 1);
  Serial.print(",\\"nivelCm\\":");
  Serial.print(nivelCm, 1);
  Serial.print(",\\"distancia\\":");
  Serial.print(distance);
  Serial.println("}");

  delay(5000);
}`;

  codigoPH = `// Sensor PH-4502C + E201-BNC
// Conexion: Pin A0 — pendiente de instalar

#define PH_PIN A0
#define SAMPLES 10
float OFFSET_PH = 0.00;

float medirPH() {
  int buf[SAMPLES];
  for(int i = 0; i < SAMPLES; i++) {
    buf[i] = analogRead(PH_PIN);
    delay(10);
  }
  int suma = 0;
  for(int i = 2; i < SAMPLES - 2; i++) {
    suma += buf[i];
  }
  float promedio = suma / 6.0;
  float voltaje = promedio * 5.0 / 1024.0;
  float ph = 3.5 * voltaje + OFFSET_PH;
  return constrain(ph, 0, 14);
}

// Cuando este conectado agregar al JSON:
// Serial.print(",\\"ph\\":");
// Serial.print(medirPH(), 2);`;

  codigoNestJS = `// src/serial/serial.service.ts
// Lee datos del Arduino via USB COM3

@Injectable()
export class SerialService implements OnModuleInit {

  private readonly PUERTO = 'COM3';
  private readonly BAUD = 9600;

  onModuleInit() {
    this.conectarArduino();
  }

  async procesarLinea(linea: string) {
    if (!linea.startsWith('{')) return;
    const datos = JSON.parse(linea);

    // 1. Actualizar nivel en MySQL
    await this.tanquesService.actualizarLectura(
      datos.tanqueId, { nivelActual: datos.nivel }
    );

    // 2. Verificar umbrales
    await this.alertasService.verificarUmbrales({
      tanqueId: datos.tanqueId,
      nivel: datos.nivel,
      ph: datos.ph,
    });

    // 3. Emitir al dashboard via WebSocket
    this.wsGateway.emitirLecturaNivel({
      tanqueId: datos.tanqueId,
      nivel: datos.nivel,
      timestamp: new Date(),
    });
  }
}`;

  constructor(
    private apiService: ApiService,
    private wsService: WebsocketService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'estado': 'dispositivos',
        'ultrasonicos': 'dispositivos',
        'arduino': 'arduino',
        'mqtt': 'mqtt',
        'logs': 'logs',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarDispositivos();
    this.cargarLogs();
    this.cargarEstadoMQTT();
    this.cargarEstadoSerial();
    this.escucharWebSocket();

    const intervalo = setInterval(() => {
      this.cargarDispositivos();
      this.cargarLogs();
      this.cargarEstadoSerial();
    }, 10000);

    this.suscripciones.push({
      unsubscribe: () => clearInterval(intervalo)
    } as any);
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach(s => s.unsubscribe());
  }

  cargarDispositivos(): void {
    this.cargando = true;
    this.apiService.getDispositivos().subscribe({
      next: (dispositivos) => {
        this.dispositivos = dispositivos.map(d => ({
          ...d,
          tanqueId: d.tanqueId || d.id,
          protocolo: d.protocolo || (d.tipo === 'gateway_mqtt' ? 'mqtt' : 'serial'),
          senal: d.senal || 85,
          bateria: d.bateria || 100,
          lecturas: d.lecturasPorMinuto || 4,
          ultimaConexion: d.ultimaConexion
            ? new Date(d.ultimaConexion).toLocaleString('es')
            : 'Nunca',
          estado: d.ultimaConexion &&
            (new Date().getTime() -
              new Date(d.ultimaConexion).getTime()) < 30000
            ? 'online' : d.estado,
        }));
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarLogs(): void {
    this.apiService.getLecturas(20).subscribe({
      next: (lecturas) => {
        this.logs = lecturas.map(l => ({
          id: l.id,
          dispositivo: l.tanqueNombre || 'Arduino Uno',
          tipo: l.tipo === 'nivel' ? 'info' :
                l.tipo === 'ph' ? 'warning' : 'info',
          mensaje: `Lectura ${l.tipo}: ${l.valor} ${l.unidad || '%'} — ${l.tanqueNombre}`,
          fecha: new Date(l.fechaLectura).toLocaleDateString('es'),
          hora: new Date(l.fechaLectura).toLocaleTimeString('es'),
        }));
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  cargarEstadoMQTT(): void {
    this.apiService.getEstadoMQTT().subscribe({
      next: (estado: any) => {
        this.estadoMQTT = estado;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  cargarEstadoSerial(): void {
    this.apiService.getEstadoSerial().subscribe({
      next: (estado: any) => {
        this.arduinoConectado = estado.conectado;
        if (estado.conectado) {
          this.ultimaLecturaArduino = new Date().toLocaleTimeString('es');
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  escucharWebSocket(): void {
    this.suscripciones.push(
      this.wsService.dispositivoStatus$.subscribe(data => {
        const dispositivo = this.dispositivos.find(d => d.ip === data.dispositivoId);
        if (dispositivo) {
          dispositivo.estado = data.estado;
          dispositivo.ultimaConexion = new Date().toLocaleString('es');
          this.cdr.detectChanges();
        }
      })
    );

    this.suscripciones.push(
      this.wsService.lecturaNivel$.subscribe(lectura => {
        this.arduinoConectado = true;
        this.ultimaLecturaArduino = new Date().toLocaleTimeString('es');

        this.logs.unshift({
          id: Date.now(),
          dispositivo: 'Arduino Uno — COM3',
          tipo: 'info',
          mensaje: `Serial USB — nivel: ${lectura.nivel}% — ${lectura.tanqueNombre}`,
          fecha: new Date().toLocaleDateString('es'),
          hora: new Date().toLocaleTimeString('es'),
        });
        if (this.logs.length > 20) this.logs.pop();

        const dispositivo = this.dispositivos.find(
          d => d.tanqueId === lectura.tanqueId ||
               d.tanque === lectura.tanqueNombre
        );
        if (dispositivo) {
          dispositivo.estado = 'online';
          dispositivo.ultimaConexion = new Date().toLocaleString('es');
          dispositivo.lecturas = 4;
          dispositivo.senal = 100;
        }

        if (this.logs.length % 5 === 0) {
          this.cargarLogs();
        }

        this.cdr.detectChanges();
      })
    );
  }

  get dispositivosFiltrados(): DispositivoIoT[] {
    return this.dispositivos.filter(d => {
      const coincideEstado = this.filtroEstado === 'todos' || d.estado === this.filtroEstado;
      const coincideTipo = this.filtroTipo === 'todos' || d.tipo === this.filtroTipo;
      const coincideBusqueda = !this.busqueda ||
        d.nombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        d.zona.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideEstado && coincideTipo && coincideBusqueda;
    });
  }

  get totalOnline(): number {
    return this.dispositivos.filter(d => d.estado === 'online').length;
  }

  get totalOffline(): number {
    return this.dispositivos.filter(d => d.estado === 'offline').length;
  }

  get totalError(): number {
    return this.dispositivos.filter(d => d.estado === 'error').length;
  }

  get totalLecturas(): number {
    return this.dispositivos.reduce((acc, d) => acc + d.lecturas, 0);
  }

  reiniciarDispositivo(dispositivo: DispositivoIoT): void {
    dispositivo.estado = 'online';
    dispositivo.ultimaConexion = new Date().toLocaleString('es');
    this.cdr.detectChanges();
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      online: '#27ae60',
      offline: '#7f8c8d',
      error: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      online: 'En linea',
      offline: 'Desconectado',
      error: 'Error',
    };
    return labels[estado] || estado;
  }

  getTipoLabel(tipo: string): string {
    const labels: Record<string, string> = {
      arduino_nivel: 'Arduino — Nivel HC-SR04',
      arduino_ph: 'Arduino — pH PH-4502C',
      gateway_mqtt: 'Gateway MQTT',
    };
    return labels[tipo] || tipo;
  }

  getTipoColor(tipo: string): string {
    const colores: Record<string, string> = {
      arduino_nivel: '#1e90d6',
      arduino_ph: '#27ae60',
      gateway_mqtt: '#9b59b6',
    };
    return colores[tipo] || '#94b5cc';
  }

  getLogColor(tipo: string): string {
    const colores: Record<string, string> = {
      info: '#1e90d6',
      warning: '#f39c12',
      error: '#e74c3c',
      conexion: '#9b59b6',
    };
    return colores[tipo] || '#94b5cc';
  }

  getBateriaColor(bateria: number): string {
    if (bateria >= 50) return '#27ae60';
    if (bateria >= 25) return '#f39c12';
    return '#e74c3c';
  }

  getSenalColor(senal: number): string {
    if (senal >= 70) return '#27ae60';
    if (senal >= 40) return '#f39c12';
    return '#e74c3c';
  }
}
