import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

// Historial de avisos enviados (o simulados) a cada cliente
@Entity('notificaciones')
export class Notificacion {

  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  usuarioId: number;

  @Column({ length: 20 })
  canal: string; // correo

  @Column({ length: 40 })
  tipo: string; // no_consumible | precaucion | recuperada | prueba

  @Column({ length: 200 })
  asunto: string;

  @Column({ length: 150 })
  destino: string;

  @Column({ length: 20 })
  estado: string; // enviado | simulado | error

  @Column({ type: 'varchar', length: 300, nullable: true })
  detalle: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  tanque: string | null;

  @CreateDateColumn()
  fecha: Date;
}
