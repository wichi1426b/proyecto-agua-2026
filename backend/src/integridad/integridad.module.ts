import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IntegridadController } from './integridad.controller';
import { IntegridadService } from './integridad.service';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Dispositivo } from '../iot/entities/dispositivo.entity';
import { Notificacion } from '../notificaciones/entities/notificacion.entity';
import { PreferenciaNotificacion } from '../notificaciones/entities/preferencia-notificacion.entity';

@Module({
  imports: [TypeOrmModule.forFeature([
    Usuario, Domicilio, Tanque, CalidadAgua, Lectura, Dispositivo,
    Notificacion, PreferenciaNotificacion,
  ])],
  controllers: [IntegridadController],
  providers: [IntegridadService],
})
export class IntegridadModule {}
