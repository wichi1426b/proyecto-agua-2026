import {
  Controller, Get, Post, Patch,
  Delete, Body, Param, ParseIntPipe,
  Query, UseGuards, Request
} from '@nestjs/common';
import { AlertasService } from './alertas.service';
import { CrearAlertaDto } from './dto/crear-alerta.dto';
import { AtenderAlertaDto } from './dto/atender-alerta.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('alertas')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AlertasController {

  constructor(private readonly alertasService: AlertasService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAll(@Query('zona') zona?: string) {
    if (zona) return this.alertasService.findByZona(zona);
    return this.alertasService.findAll();
  }

  @Get('activas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findActivas() {
    return this.alertasService.findActivas();
  }

  @Get('historial')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findHistorial() {
    return this.alertasService.findHistorial();
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.alertasService.getResumen();
  }

  @Get(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.alertasService.findOne(id);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  create(@Body() dto: CrearAlertaDto) {
    return this.alertasService.create(dto);
  }

  @Patch(':id/atender')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  atender(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: any,
    @Body() dto: AtenderAlertaDto,
  ) {
    return this.alertasService.atender(id, req.user.nombre, dto);
  }

  @Patch('atender-todas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  atenderTodas(@Request() req: any) {
    return this.alertasService.atenderTodas(req.user.nombre);
  }

  @Delete('limpiar/:modo')
  @Roles(RolUsuario.ADMINISTRADOR)
  limpiar(@Param('modo') modo: string) {
    return this.alertasService.limpiar(modo === 'todas' ? 'todas' : 'atendidas');
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.alertasService.remove(id);
  }
}