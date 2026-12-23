import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn
} from 'typeorm';

export enum EstadoZona {
  ACTIVA = 'activa',
  ALERTA = 'alerta',
  CRITICA = 'critica',
}

export enum ClasificacionZona {
  PRIORITARIA = 'prioritaria',
  NORMAL = 'normal',
  SECUNDARIA = 'secundaria',
}

@Entity('zonas')
export class Zona {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100, unique: true })
  nombre: string;

  @Column({ length: 200, nullable: true })
  descripcion: string;

  @Column({ length: 50 })
  sector: string;

  @Column({
    type: 'enum',
    enum: EstadoZona,
    default: EstadoZona.ACTIVA,
  })
  estado: EstadoZona;

  @Column({
    type: 'enum',
    enum: ClasificacionZona,
    default: ClasificacionZona.NORMAL,
  })
  clasificacion: ClasificacionZona;

  @Column({ type: 'int', default: 0 })
  totalDomicilios: number;

  @Column({ type: 'int', default: 0 })
  domiciliosActivos: number;

  @Column({ type: 'float', default: 0 })
  nivelPromedio: number;

  @Column({ type: 'float', default: 0 })
  cobertura: number;

  @Column({ type: 'float', default: 0 })
  consumoMensual: number;

  @Column({ type: 'int', default: 0 })
  poblacion: number;

  @Column({ type: 'float', nullable: true })
  latitud: number;

  @Column({ type: 'float', nullable: true })
  longitud: number;

  // Radio (en metros) del circulo que dibuja la zona en el mapa
  @Column({ type: 'int', default: 800 })
  radioMetros: number;

  @CreateDateColumn()
  fechaCreacion: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}