import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany
} from 'typeorm';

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

  @Column({ nullable: true })
  zona: string;

  @Column({ nullable: true })
  ultimoAcceso: Date;

  @CreateDateColumn()
  fechaRegistro: Date;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}