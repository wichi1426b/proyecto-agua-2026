import { Body, Controller, Get, Put, Request, UseGuards } from '@nestjs/common';
import { ClienteService } from './cliente.service';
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

  constructor(private readonly clienteService: ClienteService) {}

  @Get('resumen')
  resumen(@Request() req: any) {
    return this.clienteService.resumen(req.user.id);
  }

  @Put('domicilio')
  guardarDomicilio(@Request() req: any, @Body() dto: GuardarDomicilioDto) {
    return this.clienteService.guardarDomicilio(req.user.id, dto);
  }
}
