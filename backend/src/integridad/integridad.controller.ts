import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IntegridadService } from './integridad.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('integridad')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntegridadController {

  constructor(private readonly integridadService: IntegridadService) {}

  @Get('reporte')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  reporte() {
    return this.integridadService.reporte();
  }

  @Post('limpiar')
  @Roles(RolUsuario.ADMINISTRADOR)
  limpiar() {
    return this.integridadService.limpiar();
  }
}
