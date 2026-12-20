import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn
} from 'typeorm';

export enum EstadoCalidad {
  OPTIMO = 'optimo',
  ACEPTABLE = 'aceptable',
  CRITICO = 'critico',
}

@Entity('calidad_agua')
export class CalidadAgua {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  tanqueId: number;

  @Column({ length: 150 })
  tanqueNombre: string;

  @Column({ length: 100 })
  zona: string;

  // pH — rango DS 24176: 6.5 a 8.5
  @Column({ type: 'float', nullable: true })
  ph: number;

  // Turbidez en NTU — maximo DS 24176: 5 NTU
  @Column({ type: 'float', nullable: true })
  turbidez: number;

  // Cloro residual libre en mg/L — rango DS 24176: 0.2 a 1.0
  @Column({ type: 'float', nullable: true })
  cloro: number;

  // Temperatura en grados Celsius — maximo DS 24176: 30°C
  @Column({ type: 'float', nullable: true })
  temperatura: number;

  @Column({
    type: 'enum',
    enum: EstadoCalidad,
    default: EstadoCalidad.OPTIMO,
  })
  estado: EstadoCalidad;

  @Column({ length: 200, nullable: true })
  observaciones: string;

  // TODO: lectura real desde sensor PH-4502C via Arduino
  @Column({ length: 50, nullable: true })
  dispositivoId: string;

  @CreateDateColumn()
  fechaMedicion: Date;
}