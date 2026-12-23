import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TanquesController } from './tanques.controller';
import { TanquesService } from './tanques.service';
import { Tanque } from './entities/tanque.entity';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { AlertasModule } from '../alertas/alertas.module';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Dispositivo } from '../iot/entities/dispositivo.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tanque, Domicilio, CalidadAgua, Lectura, Dispositivo]),
    NotificacionesModule,
    AlertasModule,
  ],
  controllers: [TanquesController],
  providers: [TanquesService],
  exports: [TanquesService],
})
export class TanquesModule {}