import {
  Controller, Get, Post, Body,
  Param, ParseIntPipe, Query, UseGuards
} from '@nestjs/common';
import { CalidadService } from './calidad.service';
import { CrearCalidadDto } from './dto/crear-calidad.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('calidad')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CalidadController {

  constructor(private readonly calidadService: CalidadService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAll(@Query('limite') limite?: number) {
    return this.calidadService.findAll(limite || 50);
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.calidadService.getResumen();
  }

  @Get('zonas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getEstadisticasPorZona() {
    return this.calidadService.getEstadisticasPorZona();
  }

  @Get('ultimas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findUltimas() {
    return this.calidadService.findUltimas();
  }

  @Get('tanque/:tanqueId')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findByTanque(
    @Param('tanqueId', ParseIntPipe) tanqueId: number,
    @Query('limite') limite?: number
  ) {
    return this.calidadService.findByTanque(tanqueId, limite || 20);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  create(@Body() dto: CrearCalidadDto) {
    // TODO: este endpoint sera llamado por el sensor PH-4502C via Arduino
    return this.calidadService.create(dto);
  }
}