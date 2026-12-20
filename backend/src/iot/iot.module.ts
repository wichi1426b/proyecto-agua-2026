import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IotController } from './iot.controller';
import { IotService } from './iot.service';
import { Lectura } from './entities/lectura.entity';
import { Dispositivo } from './entities/dispositivo.entity';
import { TanquesModule } from '../tanques/tanques.module';
import { AlertasModule } from '../alertas/alertas.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lectura, Dispositivo]),
    TanquesModule,
    AlertasModule,
    WebsocketModule,
  ],
  controllers: [IotController],
  providers: [IotService],
  exports: [IotService],
})
export class IotModule {}