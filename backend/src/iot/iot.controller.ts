import {
  Controller, Get, Post, Body,
  Param, ParseIntPipe, Query, UseGuards
} from '@nestjs/common';
import { IotService } from './iot.service';
import { LecturaMqttDto } from './dto/lectura-mqtt.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('iot')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IotController {

  constructor(private readonly iotService: IotService) {}

  @Get('dispositivos')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAllDispositivos() {
    return this.iotService.findAllDispositivos();
  }

  @Get('lecturas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAllLecturas(@Query('limite') limite?: number) {
    return this.iotService.findAllLecturas(limite || 50);
  }

  @Get('lecturas/tanque/:tanqueId')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findLecturasByTanque(
    @Param('tanqueId', ParseIntPipe) tanqueId: number,
    @Query('limite') limite?: number
  ) {
    return this.iotService.findLecturasByTanque(tanqueId, limite || 20);
  }

  @Get('mqtt/estado')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getEstadoMQTT() {
    return this.iotService.getEstadoMQTT();
  }

  @Post('simular')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  simularLectura(@Body() dto: LecturaMqttDto) {
    // TODO: eliminar este endpoint cuando Arduino este conectado
    return this.iotService.simularLectura(dto);
  }

  @Post('comando/:dispositivoId')
  @Roles(RolUsuario.ADMINISTRADOR)
  enviarComando(
    @Param('dispositivoId') dispositivoId: string,
    @Body('accion') accion: string
  ) {
    // TODO: enviar comando al Arduino via MQTT
    this.iotService.publicarComando(dispositivoId, accion);
    return { mensaje: `Comando ${accion} enviado a ${dispositivoId}` };
  }
}