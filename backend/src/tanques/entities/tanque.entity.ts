import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum TipoTanque {
  PRINCIPAL = 'principal',
  DOMICILIARIO = 'domiciliario',
}

export enum EstadoTanque {
  OPTIMO = 'optimo',
  MINIMO = 'minimo',
  CRITICO = 'critico',
}

@Entity('tanques')
export class Tanque {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  nombre: string;

  @Column({
    type: 'enum',
    enum: TipoTanque,
    default: TipoTanque.PRINCIPAL,
  })
  tipo: TipoTanque;

  @Column({ length: 100 })
  zona: string;

  @Column({ length: 200 })
  direccion: string;

  @Column({ type: 'float', default: 0 })
  capacidad: number;

  @Column({ type: 'float', default: 0 })
  nivelActual: number;

  @Column({
    type: 'enum',
    enum: EstadoTanque,
    default: EstadoTanque.OPTIMO,
  })
  estado: EstadoTanque;

  @Column({ type: 'float', nullable: true })
  ph: number;

  @Column({ default: true })
  activo: boolean;

  @Column({ nullable: true })
  ultimaLectura: Date;

  // TODO: coordenadas para ubicacion en mapa
  @Column({ type: 'float', nullable: true })
  latitud: number;

  @Column({ type: 'float', nullable: true })
  longitud: number;

  @CreateDateColumn()
  fechaCreacion: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}