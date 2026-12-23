import { Body, Controller, Get, Post, Put, Request, UseGuards } from '@nestjs/common';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { GuardarPreferenciasDto } from './dto/guardar-preferencias.dto';
import { ClienteService } from './cliente.service';
import { ReportarFugaDto } from './dto/reportar-fuga.dto';
import { GuardarDomicilioDto } from './dto/guardar-domicilio.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

// El id siempre sale del token: un cliente nunca puede pedir datos de otro
@Controller('cliente')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.USUARIO)
export class ClienteController {

  constructor(
    private readonly clienteService: ClienteService,
    private readonly notificaciones: NotificacionesService,
  ) {}

  @Get('resumen')
  resumen(@Request() req: any) {
    return this.clienteService.resumen(req.user.id);
  }

  @Get('notificaciones')
  notificacionesDelCliente(@Request() req: any) {
    return this.notificaciones.obtener(req.user.id);
  }

  @Put('notificaciones')
  guardarNotificaciones(@Request() req: any, @Body() dto: GuardarPreferenciasDto) {
    return this.notificaciones.guardarPreferencias(req.user.id, dto.correo);
  }

  @Post('notificaciones/prueba')
  pruebaNotificacion(@Request() req: any) {
    return this.notificaciones.enviarPrueba(req.user.id);
  }

  @Put('domicilio')
  guardarDomicilio(@Request() req: any, @Body() dto: GuardarDomicilioDto) {
    return this.clienteService.guardarDomicilio(req.user.id, dto);
  }

  @Post('fugas')
  reportarFuga(@Request() req: any, @Body() dto: ReportarFugaDto) {
    return this.clienteService.reportarFuga(req.user.id, dto);
  }
}
