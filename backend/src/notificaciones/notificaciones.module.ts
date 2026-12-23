import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { Notificacion } from './entities/notificacion.entity';
import { PreferenciaNotificacion } from './entities/preferencia-notificacion.entity';
import { CorreoService } from './correo.service';
import { NotificacionesService } from './notificaciones.service';
import { ConfiguracionModule } from '../configuracion/configuracion.module';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Domicilio, Tanque, Notificacion, PreferenciaNotificacion]), ConfiguracionModule],
  providers: [CorreoService, NotificacionesService],
  exports: [NotificacionesService, CorreoService],
})
export class NotificacionesModule {}
