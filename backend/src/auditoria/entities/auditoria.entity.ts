import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn
} from 'typeorm';

export enum AccionAuditoria {
  LOGIN = 'login',
  LOGOUT = 'logout',
  CREAR = 'crear',
  ACTUALIZAR = 'actualizar',
  ELIMINAR = 'eliminar',
  VER = 'ver',
  ATENDER_ALERTA = 'atender_alerta',
  GENERAR_REPORTE = 'generar_reporte',
  SIMULAR_LECTURA = 'simular_lectura',
  CONFIGURAR = 'configurar',
}

export enum ModuloAuditoria {
  AUTH = 'Auth',
  USUARIOS = 'Usuarios',
  TANQUES = 'Tanques',
  ZONAS = 'Zonas',
  DOMICILIOS = 'Domicilios',
  ALERTAS = 'Alertas',
  IOT = 'IoT',
  CALIDAD = 'Calidad',
  RED = 'Red',
  REPORTES = 'Reportes',
  CONFIGURACION = 'Configuracion',
  SISTEMA = 'Sistema',
}

@Entity('auditoria')
export class Auditoria {

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  usuario: string;

  @Column({ length: 100, nullable: true })
  email: string;

  @Column({ length: 50 })
  rol: string;

  @Column({
    type: 'enum',
    enum: AccionAuditoria,
    default: AccionAuditoria.VER,
  })
  accion: AccionAuditoria;

  @Column({
    type: 'enum',
    enum: ModuloAuditoria,
    default: ModuloAuditoria.SISTEMA,
  })
  modulo: ModuloAuditoria;

  @Column({ length: 300 })
  detalle: string;

  @Column({ length: 50, nullable: true })
  ip: string;

  @Column({ length: 200, nullable: true })
  userAgent: string;

  @Column({ type: 'boolean', default: true })
  exitoso: boolean;

  @CreateDateColumn()
  fechaAccion: Date;
}