import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum SeveridadFuga {
  LEVE = 'leve',
  MODERADA = 'moderada',
  GRAVE = 'grave',
}

@Entity('fugas')
export class Fuga {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  sector: string;

  @Column({ length: 100 })
  zona: string;

  @Column({ length: 200 })
  ubicacion: string;

  @Column({
    type: 'enum',
    enum: SeveridadFuga,
    default: SeveridadFuga.LEVE,
  })
  severidad: SeveridadFuga;

  @Column({
    type: 'enum',
    enum: ['detectada', 'en_reparacion', 'reparada'],
    default: 'detectada',
  })
  estado: string;

  @Column({ type: 'float', default: 0 })
  perdidaEstimada: number; // L/hora

  @Column({ length: 200, nullable: true })
  descripcion: string;

  @Column({ length: 100, nullable: true })
  reportadoPor: string;

  @Column({ nullable: true })
  fechaReparacion: Date;

  @Column({ type: 'float', nullable: true })
  latitud: number;

  @Column({ type: 'float', nullable: true })
  longitud: number;

  @CreateDateColumn()
  fechaDeteccion: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}