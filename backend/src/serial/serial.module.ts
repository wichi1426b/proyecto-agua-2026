import { Module } from '@nestjs/common';
import { SerialController } from './serial.controller';
import { SerialService } from './serial.service';
import { TanquesModule } from '../tanques/tanques.module';
import { AlertasModule } from '../alertas/alertas.module';
import { CalidadModule } from '../calidad/calidad.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    TanquesModule,
    AlertasModule,
    CalidadModule,
    WebsocketModule,
  ],
  controllers: [SerialController],
  providers: [SerialService],
  exports: [SerialService],
})
export class SerialModule {}