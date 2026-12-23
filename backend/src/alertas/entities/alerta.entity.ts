import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum TipoAlerta {
  CRITICO = 'critico',
  WARNING = 'warning',
  INFO = 'info',
}

export enum CategoriaAlerta {
  NIVEL = 'nivel',
  PH = 'ph',
  SUMINISTRO = 'suministro',
  CONSUMO = 'consumo',
  DISPOSITIVO = 'dispositivo',
  SOLICITUD = 'solicitud',
  FUGA = 'fuga',
}

export enum EstadoAlerta {
  ACTIVA = 'activa',
  ATENDIDA = 'atendida',
}

@Entity('alertas')
export class Alerta {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    type: 'enum',
    enum: TipoAlerta,
    default: TipoAlerta.INFO,
  })
  tipo: TipoAlerta;

  @Column({
    type: 'enum',
    enum: CategoriaAlerta,
    default: CategoriaAlerta.NIVEL,
  })
  categoria: CategoriaAlerta;

  @Column({ length: 200 })
  mensaje: string;

  @Column({ length: 300, nullable: true })
  detalle: string;

  @Column({ length: 100 })
  zona: string;

  @Column({ length: 150 })
  tanque: string;

  @Column({
    type: 'enum',
    enum: EstadoAlerta,
    default: EstadoAlerta.ACTIVA,
  })
  estado: EstadoAlerta;

  @Column({ length: 100, nullable: true })
  atendidaPor: string;

  @Column({ nullable: true })
  fechaAtendida: Date;

  // TODO: valor que genero la alerta — desde sensor Arduino
  @Column({ type: 'float', nullable: true })
  valorDetectado: number;

  @Column({ type: 'float', nullable: true })
  umbralConfigurado: number;

  @CreateDateColumn()
  fechaCreacion: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}