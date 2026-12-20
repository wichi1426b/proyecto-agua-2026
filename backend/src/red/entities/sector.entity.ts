import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum EstadoSector {
  ACTIVO = 'activo',
  ALERTA = 'alerta',
  CRITICO = 'critico',
  MANTENIMIENTO = 'mantenimiento',
}

export enum EstadoFuga {
  DETECTADA = 'detectada',
  EN_REPARACION = 'en_reparacion',
  REPARADA = 'reparada',
}

@Entity('sectores')
export class Sector {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 100 })
  zona: string;

  @Column({
    type: 'enum',
    enum: EstadoSector,
    default: EstadoSector.ACTIVO,
  })
  estado: EstadoSector;

  @Column({ type: 'float', default: 0 })
  presion: number; // PSI

  @Column({ type: 'float', default: 0 })
  caudal: number; // L/s

  @Column({ type: 'int', default: 0 })
  domiciliosConectados: number;

  @Column({ type: 'float', default: 0 })
  longitudRed: number; // km

  @Column({ type: 'float', nullable: true })
  latitud: number;

  @Column({ type: 'float', nullable: true })
  longitud: number;

  @Column({ default: true })
  activo: boolean;

  // TODO: datos reales desde sensores de presion via Arduino
  @CreateDateColumn()
  fechaCreacion: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}