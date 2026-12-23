import {
  Controller, Get, Post, Param, Body, ParseIntPipe, UseGuards, BadRequestException
} from '@nestjs/common';
import { SimulacionService, Escenario } from './simulacion.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('simulacion')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
export class SimulacionController {

  constructor(private readonly simulacion: SimulacionService) {}

  @Get('estado')
  estado() { return this.simulacion.estado(); }

  @Post('iniciar')
  iniciar() { return this.simulacion.iniciar(); }

  @Post('detener')
  detener() { return this.simulacion.detener(); }

  @Post('eliminar')
  @Roles(RolUsuario.ADMINISTRADOR)
  eliminar() { return this.simulacion.eliminar(); }

  @Post('escenario/:id')
  escenario(@Param('id', ParseIntPipe) id: number, @Body('escenario') escenario: string) {
    if (!['ok', 'advertencia', 'critico'].includes(escenario)) {
      throw new BadRequestException('Escenario invalido (ok, advertencia o critico)');
    }
    return this.simulacion.forzarEscenario(id, escenario as Escenario);
  }
}
