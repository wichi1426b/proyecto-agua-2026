import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TanquesController } from './tanques.controller';
import { TanquesService } from './tanques.service';
import { Tanque } from './entities/tanque.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Tanque])],
  controllers: [TanquesController],
  providers: [TanquesService],
  exports: [TanquesService],
})
export class TanquesModule {}