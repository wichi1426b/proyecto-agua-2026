import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { Notificacion } from './entities/notificacion.entity';
import { PreferenciaNotificacion } from './entities/preferencia-notificacion.entity';
import { CorreoService } from './correo.service';
import { NotificacionesService } from './notificaciones.service';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Domicilio, Tanque, Notificacion, PreferenciaNotificacion])],
  providers: [CorreoService, NotificacionesService],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}
