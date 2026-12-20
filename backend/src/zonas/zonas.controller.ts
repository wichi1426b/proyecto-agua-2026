import {
  Controller, Get, Post, Put,
  Delete, Body, Param, ParseIntPipe,
  UseGuards
} from '@nestjs/common';
import { ZonasService } from './zonas.service';
import { CrearZonaDto } from './dto/crear-zona.dto';
import { ActualizarZonaDto } from './dto/actualizar-zona.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('zonas')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ZonasController {

  constructor(private readonly zonasService: ZonasService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAll() {
    return this.zonasService.findAll();
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.zonasService.getResumen();
  }

  @Get(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.zonasService.findOne(id);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR)
  create(@Body() dto: CrearZonaDto) {
    return this.zonasService.create(dto);
  }

  @Put(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarZonaDto
  ) {
    return this.zonasService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.zonasService.remove(id);
  }
}