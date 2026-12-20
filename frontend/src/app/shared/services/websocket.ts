import { Injectable, OnDestroy } from '@angular/core';
import { Subject, BehaviorSubject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';

export interface LecturaNivel {
  tanqueId: number;
  tanqueNombre: string;
  zona: string;
  nivel: number;
  estado: string;
  timestamp: Date;
}

export interface LecturaPH {
  tanqueId: number;
  tanqueNombre: string;
  zona: string;
  ph: number;
  timestamp: Date;
}

export interface AlertaNueva {
  id: number;
  tipo: string;
  categoria: string;
  mensaje: string;
  zona: string;
  tanque: string;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class WebsocketService implements OnDestroy {

  private socket: Socket | null = null;
  private readonly URL = environment.wsUrl;

  // Subjects para cada tipo de evento
  lecturaNivel$ = new Subject<LecturaNivel>();
  lecturaPH$ = new Subject<LecturaPH>();
  alertaNueva$ = new Subject<AlertaNueva>();
  dashboardUpdate$ = new Subject<any>();
  dispositivoStatus$ = new Subject<any>();
  conectado$ = new BehaviorSubject<boolean>(false);

  conectar(): void {
    if (this.socket?.connected) return;

    const token = localStorage.getItem('token');

    this.socket = io(this.URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 3000,
    });

    this.socket.on('connect', () => {
      console.log('WebSocket conectado a AquaMonitor');
      this.conectado$.next(true);
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket desconectado');
      this.conectado$.next(false);
    });

    this.socket.on('conexion_exitosa', (data: any) => {
      console.log('Conexion exitosa:', data.mensaje);
    });

    // Escuchar lecturas de nivel — sensor ultrasonico Arduino
    // TODO: datos reales cuando Arduino este conectado via MQTT
    this.socket.on('lectura_nivel', (data: LecturaNivel) => {
      this.lecturaNivel$.next(data);
    });

    // Escuchar lecturas de pH — sensor PH-4502C Arduino
    // TODO: datos reales cuando Arduino este conectado via MQTT
    this.socket.on('lectura_ph', (data: LecturaPH) => {
      this.lecturaPH$.next(data);
    });

    // Escuchar nuevas alertas automaticas
    this.socket.on('alerta_nueva', (data: AlertaNueva) => {
      this.alertaNueva$.next(data);
    });

    // Escuchar actualizaciones del dashboard
    this.socket.on('dashboard_update', (data: any) => {
      this.dashboardUpdate$.next(data);
    });

    // Escuchar cambios de estado de dispositivos IoT
    this.socket.on('dispositivo_status', (data: any) => {
      this.dispositivoStatus$.next(data);
    });
  }

  desconectar(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.conectado$.next(false);
    }
  }

  ping(): void {
    this.socket?.emit('ping');
  }

  solicitarEstado(): void {
    this.socket?.emit('solicitar_estado');
  }

  estaConectado(): boolean {
    return this.socket?.connected || false;
  }

  ngOnDestroy(): void {
    this.desconectar();
  }
}