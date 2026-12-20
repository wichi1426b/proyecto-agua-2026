import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedController } from './red.controller';
import { RedService } from './red.service';
import { Sector } from './entities/sector.entity';
import { Fuga } from './entities/fuga.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Sector, Fuga])],
  controllers: [RedController],
  providers: [RedService],
  exports: [RedService],
})
export class RedModule {}