import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { validarOrigen } from '../config/cors';

@WebSocketGateway({
  cors: {
    origin: validarOrigen,
    credentials: true,
  },
  namespace: '/aquamonitor',
})
export class WebsocketGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {

  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(WebsocketGateway.name);
  private clientesConectados = 0;

  afterInit() {
    this.logger.log('WebSocket Gateway iniciado — /aquamonitor');
  }

  handleConnection(client: Socket) {
    this.clientesConectados++;
    this.logger.log(
      `Cliente conectado: ${client.id} — Total: ${this.clientesConectados}`
    );

    // Enviar estado inicial al cliente
    client.emit('conexion_exitosa', {
      mensaje: 'Conectado a AquaMonitor en tiempo real',
      timestamp: new Date(),
    });
  }

  handleDisconnect(client: Socket) {
    this.clientesConectados--;
    this.logger.log(
      `Cliente desconectado: ${client.id} — Total: ${this.clientesConectados}`
    );
  }

  // Emitir lectura de nivel a todos los clientes
  // TODO: llamado por IotService cuando Arduino envia datos via MQTT
  emitirLecturaNivel(datos: {
    tanqueId: number;
    tanqueNombre: string;
    zona: string;
    nivel: number;
    estado: string;
    timestamp: Date;
  }): void {
    this.server.emit('lectura_nivel', datos);
    this.logger.log(
      `Lectura nivel emitida: ${datos.tanqueNombre} — ${datos.nivel}%`
    );
  }

  // Emitir lectura de pH a todos los clientes
  // TODO: llamado por IotService cuando sensor PH-4502C envia datos
  emitirLecturaPH(datos: {
    tanqueId: number;
    tanqueNombre: string;
    zona: string;
    ph: number;
    timestamp: Date;
  }): void {
    this.server.emit('lectura_ph', datos);
    this.logger.log(
      `Lectura pH emitida: ${datos.tanqueNombre} — pH ${datos.ph}`
    );
  }

  // Emitir nueva alerta a todos los clientes
  emitirAlerta(alerta: any): void {
    this.server.emit('alerta_nueva', alerta);
    this.logger.log(`Alerta emitida: ${alerta.mensaje}`);
  }

  // Emitir cambio de estado de dispositivo IoT
  emitirEstadoDispositivo(datos: {
    dispositivoId: string;
    estado: string;
    timestamp: Date;
  }): void {
    this.server.emit('dispositivo_status', datos);
  }

  // Emitir actualizacion general del dashboard
  emitirActualizacionDashboard(datos: any): void {
    this.server.emit('dashboard_update', datos);
  }

  // Escuchar ping del cliente para mantener conexion
  @SubscribeMessage('ping')
  handlePing(client: Socket): void {
    client.emit('pong', { timestamp: new Date() });
  }

  // Escuchar solicitud de estado actual
  @SubscribeMessage('solicitar_estado')
  handleSolicitarEstado(client: Socket): void {
    client.emit('estado_actual', {
      clientesConectados: this.clientesConectados,
      timestamp: new Date(),
      mensaje: 'Sistema AquaMonitor operativo',
    });
  }

  getClientesConectados(): number {
    return this.clientesConectados;
  }
}