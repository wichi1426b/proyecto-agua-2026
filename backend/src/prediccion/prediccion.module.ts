import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PrediccionController } from './prediccion.controller';
import { PrediccionService } from './prediccion.service';
import { Tanque } from '../tanques/entities/tanque.entity';
import { Zona } from '../zonas/entities/zona.entity';
import { Alerta } from '../alertas/entities/alerta.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tanque, Zona, Alerta, Lectura, CalidadAgua
    ])
  ],
  controllers: [PrediccionController],
  providers: [PrediccionService],
  exports: [PrediccionService],
})
export class PrediccionModule {}