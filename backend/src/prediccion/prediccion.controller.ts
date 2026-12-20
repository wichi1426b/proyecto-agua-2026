import {
  Controller, Get, Query,
  ParseIntPipe, Optional, UseGuards
} from '@nestjs/common';
import { PrediccionService } from './prediccion.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('prediccion')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PrediccionController {

  constructor(private readonly prediccionService: PrediccionService) {}

  @Get('desabasto')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  calcularDesabasto() {
    return this.prediccionService.calcularPrediccionDesabasto();
  }

  @Get('tendencias')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  calcularTendencias() {
    return this.prediccionService.calcularTendencias();
  }

  @Get('riesgo')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  calcularRiesgo() {
    return this.prediccionService.calcularZonasRiesgo();
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.prediccionService.getResumenPrediccion();
  }

  @Get('comportamiento')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getComportamiento(@Query('tanqueId') tanqueId?: string) {
    const id = tanqueId ? parseInt(tanqueId) : undefined;
    return this.prediccionService.getComportamientoHidrico(id);
  }
}