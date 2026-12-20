import { Controller, Get, UseGuards } from '@nestjs/common';
import { SerialService } from './serial.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('serial')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SerialController {

  constructor(private readonly serialService: SerialService) {}

  @Get('estado')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getEstado() {
    return this.serialService.getEstado();
  }
}