import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
import { Tanque } from '../tanques/entities/tanque.entity';
import { Alerta } from '../alertas/entities/alerta.entity';
import { Zona } from '../zonas/entities/zona.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { Fuga } from '../red/entities/fuga.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tanque, Alerta, Zona, Domicilio, Lectura, Usuario, CalidadAgua, Fuga])
  ],
  controllers: [ReportesController],
  providers: [ReportesService],
  exports: [ReportesService],
})
export class ReportesModule {}