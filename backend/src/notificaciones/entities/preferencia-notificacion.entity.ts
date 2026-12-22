import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

// Canales que el cliente quiere usar. Si no tiene fila, se asumen los valores por defecto.
@Entity('preferencias_notificacion')
export class PreferenciaNotificacion {

  @PrimaryColumn({ type: 'int' })
  usuarioId: number;

  @Column({ default: true })
  correo: boolean;

  @UpdateDateColumn()
  fechaActualizacion: Date;
}
