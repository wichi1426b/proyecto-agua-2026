import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn
} from 'typeorm';
import { Usuario } from '../../usuarios/entities/usuario.entity';

export enum EstadoDomicilio {
  PENDIENTE = 'pendiente',
  INSTALADO = 'instalado',
  ACTIVO = 'activo',
  INACTIVO = 'inactivo',
}

@Entity('domicilios')
export class Domicilio {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 100 })
  apellido: string;

  @Column({ length: 20 })
  ci: string;

  @Column({ length: 20, nullable: true })
  telefono: string;

  @Column({ length: 150 })
  email: string;

  @Column({ length: 100 })
  zona: string;

  @Column({ length: 200 })
  direccion: string;

  @Column({ type: 'float', nullable: true })
  latitud: number;

  @Column({ type: 'float', nullable: true })
  longitud: number;

  @Column({
    type: 'enum',
    enum: EstadoDomicilio,
    default: EstadoDomicilio.PENDIENTE,
  })
  estado: EstadoDomicilio;

  @Column({ nullable: true })
  fechaInstalacion: Date;

  // Nombres de los tanques del domicilio separados por " | " (ver tanques-domicilio.ts)
  @Column({ length: 500, nullable: true })
  tanqueAsignado: string;

  @Column({ type: 'float', nullable: true })
  nivelActual: number;

  // TODO: relacion con usuario del sistema
  @ManyToOne(() => Usuario, { nullable: true, eager: false })
  @JoinColumn({ name: 'usuarioId' })
  usuario: Usuario;

  @Column({ nullable: true })
  usuarioId: number;

  @CreateDateColumn()
  fechaRegistro: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}