import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';
import { Usuario } from './entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Notificacion } from '../notificaciones/entities/notificacion.entity';
import { PreferenciaNotificacion } from '../notificaciones/entities/preferencia-notificacion.entity';

import { NotificacionesModule } from '../notificaciones/notificaciones.module';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Domicilio, Notificacion, PreferenciaNotificacion]), NotificacionesModule],
  controllers: [UsuariosController],
  providers: [UsuariosService],
  exports: [UsuariosService],
})
export class UsuariosModule {}