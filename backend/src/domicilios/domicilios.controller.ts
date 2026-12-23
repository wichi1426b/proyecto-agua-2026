import {
  Controller, Get, Post, Put, Patch,
  Delete, Body, Param, ParseIntPipe,
  Query, UseGuards
} from '@nestjs/common';
import { DomiciliosService } from './domicilios.service';
import { CrearDomicilioDto } from './dto/crear-domicilio.dto';
import { ActualizarDomicilioDto } from './dto/actualizar-domicilio.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { EstadoDomicilio } from './entities/domicilio.entity';

@Controller('domicilios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DomiciliosController {

  constructor(private readonly domiciliosService: DomiciliosService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAll(
    @Query('zona') zona?: string,
    @Query('estado') estado?: EstadoDomicilio,
  ) {
    if (zona) return this.domiciliosService.findByZona(zona);
    if (estado) return this.domiciliosService.findByEstado(estado);
    return this.domiciliosService.findAll();
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.domiciliosService.getResumen();
  }

  @Get('pendientes')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getPendientes() {
    return this.domiciliosService.findPendientes();
  }

  // Los clientes usan /api/cliente/resumen, que toma su id del token
  @Get('usuario/:usuarioId')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findByUsuario(@Param('usuarioId', ParseIntPipe) usuarioId: number) {
    return this.domiciliosService.findByUsuario(usuarioId);
  }

  @Get(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.domiciliosService.findOne(id);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  create(@Body() dto: CrearDomicilioDto) {
    return this.domiciliosService.create(dto);
  }

  @Put(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarDomicilioDto
  ) {
    return this.domiciliosService.update(id, dto);
  }

  @Post(':id/tanques')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  agregarTanques(
    @Param('id', ParseIntPipe) id: number,
    @Body('cantidad', ParseIntPipe) cantidad: number,
  ) {
    return this.domiciliosService.agregarTanques(id, Math.min(Math.max(cantidad, 1), 20));
  }

  @Patch(':id/instalar')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  instalar(
    @Param('id', ParseIntPipe) id: number,
    @Body('tanqueAsignado') tanqueAsignado: string
  ) {
    // TODO: endpoint llamado por el tecnico al instalar Arduino
    return this.domiciliosService.instalar(id, tanqueAsignado);
  }

  @Patch(':id/activar')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  activar(@Param('id', ParseIntPipe) id: number) {
    // TODO: endpoint llamado cuando Arduino empieza a enviar datos MQTT
    return this.domiciliosService.activar(id);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.domiciliosService.remove(id);
  }
}