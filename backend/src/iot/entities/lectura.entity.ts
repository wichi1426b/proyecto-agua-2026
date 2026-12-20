import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn
} from 'typeorm';

export enum TipoLectura {
  NIVEL = 'nivel',
  PH = 'ph',
  TURBIDEZ = 'turbidez',
  TEMPERATURA = 'temperatura',
}

@Entity('lecturas')
export class Lectura {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  tanqueId: number;

  @Column({ length: 150 })
  tanqueNombre: string;

  @Column({ length: 100 })
  zona: string;

  @Column({
    type: 'enum',
    enum: TipoLectura,
  })
  tipo: TipoLectura;

  @Column({ type: 'float' })
  valor: number;

  @Column({ length: 20, nullable: true })
  unidad: string;

  @Column({ length: 50, nullable: true })
  dispositivoId: string;

  // TODO: datos reales del sensor Arduino via MQTT
  @CreateDateColumn()
  fechaLectura: Date;
}