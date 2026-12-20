import {
  Controller, Get, Post, Put, Patch,
  Delete, Body, Param, ParseIntPipe,
  Query, UseGuards
} from '@nestjs/common';
import { TanquesService } from './tanques.service';
import { CrearTanqueDto } from './dto/crear-tanque.dto';
import { ActualizarTanqueDto } from './dto/actualizar-tanque.dto';
import { LecturaTanqueDto } from './dto/lectura-tanque.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { TipoTanque } from './entities/tanque.entity';

@Controller('tanques')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TanquesController {

  constructor(private readonly tanquesService: TanquesService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAll(@Query('tipo') tipo?: TipoTanque, @Query('zona') zona?: string) {
    if (tipo) return this.tanquesService.findByTipo(tipo);
    if (zona) return this.tanquesService.findByZona(zona);
    return this.tanquesService.findAll();
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.tanquesService.getResumen();
  }

  @Get(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.tanquesService.findOne(id);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR)
  create(@Body() dto: CrearTanqueDto) {
    return this.tanquesService.create(dto);
  }

  @Put(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarTanqueDto
  ) {
    return this.tanquesService.update(id, dto);
  }

  @Patch(':id/lectura')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  actualizarLectura(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: LecturaTanqueDto
  ) {
    // TODO: este endpoint sera llamado por el modulo IoT
    // cuando el sensor Arduino envia datos via MQTT
    return this.tanquesService.actualizarLectura(id, dto);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.tanquesService.remove(id);
  }
}