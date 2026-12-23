import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum TipoDispositivo {
  ARDUINO_NIVEL = 'arduino_nivel',
  ARDUINO_PH = 'arduino_ph',
  GATEWAY_MQTT = 'gateway_mqtt',
}

export enum EstadoDispositivo {
  ONLINE = 'online',
  OFFLINE = 'offline',
  ERROR = 'error',
}

@Entity('dispositivos')
export class Dispositivo {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  nombre: string;

  @Column({
    type: 'enum',
    enum: TipoDispositivo,
  })
  tipo: TipoDispositivo;

  @Column({ length: 150 })
  tanque: string;

  @Column({ type: 'int', nullable: true })
  tanqueId: number;

  @Column({ length: 100 })
  zona: string;

  @Column({
    type: 'enum',
    enum: EstadoDispositivo,
    default: EstadoDispositivo.OFFLINE,
  })
  estado: EstadoDispositivo;

  @Column({ length: 50, nullable: true })
  ip: string;

  @Column({ length: 20, nullable: true })
  version: string;

  @Column({ type: 'int', default: 0 })
  senal: number;

  @Column({ type: 'int', default: 100 })
  bateria: number;

  @Column({ type: 'int', default: 0 })
  lecturasPorMinuto: number;

  @Column({ nullable: true })
  ultimaConexion: Date;

  // Dispositivo de PRUEBA: genera lecturas ficticias (no son reales)
  @Column({ type: 'boolean', default: false })
  esPrueba: boolean;

  // Perfil de las lecturas ficticias: normal | bajo | critico
  @Column({ length: 10, default: 'normal' })
  perfilPrueba: string;

  // TODO: dispositivo Arduino real con sensor HC-SR04 o PH-4502C
  @CreateDateColumn()
  fechaRegistro: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}