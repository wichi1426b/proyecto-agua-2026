import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { ClienteController } from './cliente.controller';
import { ClienteService } from './cliente.service';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, Domicilio, Tanque, CalidadAgua]), NotificacionesModule],
  controllers: [ClienteController],
  providers: [ClienteService],
})
export class ClienteModule {}
