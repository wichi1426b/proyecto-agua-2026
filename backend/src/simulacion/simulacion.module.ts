import { Module } from '@nestjs/common';
import { SimulacionController } from './simulacion.controller';
import { SimulacionService } from './simulacion.service';
import { TanquesModule } from '../tanques/tanques.module';
import { CalidadModule } from '../calidad/calidad.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [TanquesModule, CalidadModule, WebsocketModule],
  controllers: [SimulacionController],
  providers: [SimulacionService],
})
export class SimulacionModule {}
