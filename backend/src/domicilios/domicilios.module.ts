import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DomiciliosController } from './domicilios.controller';
import { DomiciliosService } from './domicilios.service';
import { Domicilio } from './entities/domicilio.entity';
import { Tanque } from '../tanques/entities/tanque.entity';
import { TanquesModule } from '../tanques/tanques.module';

@Module({
  imports: [TypeOrmModule.forFeature([Domicilio, Tanque]), TanquesModule],
  controllers: [DomiciliosController],
  providers: [DomiciliosService],
  exports: [DomiciliosService],
})
export class DomiciliosModule {}