import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany, BeforeInsert
} from 'typeorm';
import { generarCodigoAcceso } from '../codigo-acceso';

export enum RolUsuario {
  ADMINISTRADOR = 'administrador',
  OPERADOR = 'operador',
  USUARIO = 'usuario',
}

@Entity('usuarios')
export class Usuario {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  nombre: string;

  @Column({ length: 100 })
  apellido: string;

  @Column({ length: 20, unique: true })
  ci: string;

  @Column({ length: 20, nullable: true })
  telefono: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({
    type: 'enum',
    enum: RolUsuario,
    default: RolUsuario.USUARIO,
  })
  rol: RolUsuario;

  @Column({ default: true })
  activo: boolean;

  // Cuenta creada por auto-registro que espera la aprobacion del administrador
  @Column({ default: false })
  pendienteAprobacion: boolean;

  @Column({ nullable: true })
  zona: string;

  // Codigo personal unico: el administrador lo entrega al cliente para
  // que active su cuenta sin volver a registrarse.
  @Column({ type: 'varchar', length: 20, unique: true, nullable: true })
  codigoAcceso: string | null;

  @BeforeInsert()
  asignarCodigoAcceso() {
    if (!this.codigoAcceso) this.codigoAcceso = generarCodigoAcceso();
  }

  @Column({ nullable: true })
  ultimoAcceso: Date;

  @CreateDateColumn()
  fechaRegistro: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}