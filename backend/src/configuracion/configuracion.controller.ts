import {
  Controller, Get, Post, Body,
  Query, UseGuards
} from '@nestjs/common';
import { ConfiguracionService } from './configuracion.service';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('configuracion')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ConfiguracionController {

  constructor(
    private readonly configuracionService: ConfiguracionService
  ) {}

  // Cualquier usuario con sesion (el menu muestra el nombre del sistema)
  @Get('publica')
  publica() {
    return this.configuracionService.publica();
  }

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR)
  findAll(@Query('grupo') grupo?: string) {
    if (grupo) return this.configuracionService.findByGrupo(grupo);
    return this.configuracionService.findAll();
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR)
  upsert(@Body() dto: ActualizarConfiguracionDto) {
    return this.configuracionService.upsert(dto);
  }

  @Post('guardar-todo')
  @Roles(RolUsuario.ADMINISTRADOR)
  upsertMultiple(@Body() configs: ActualizarConfiguracionDto[]) {
    return this.configuracionService.upsertMultiple(configs);
  }
}