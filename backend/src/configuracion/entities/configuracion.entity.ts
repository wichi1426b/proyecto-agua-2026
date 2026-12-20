import {
  Entity, PrimaryGeneratedColumn, Column,
  UpdateDateColumn
} from 'typeorm';

@Entity('configuracion')
export class Configuracion {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100, unique: true })
  clave: string;

  @Column({ type: 'text' })
  valor: string;

  @Column({ length: 200, nullable: true })
  descripcion: string;

  @Column({ length: 50, default: 'general' })
  grupo: string;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}