import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CalidadController } from './calidad.controller';
import { CalidadService } from './calidad.service';
import { CalidadAgua } from './entities/calidad.entity';
import { AlertasModule } from '../alertas/alertas.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([CalidadAgua]),
    AlertasModule,
  ],
  controllers: [CalidadController],
  providers: [CalidadService],
  exports: [CalidadService],
})
export class CalidadModule {}