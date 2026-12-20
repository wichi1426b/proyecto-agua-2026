import {
  Controller, Get, Post, Body,
  Query, UseGuards
} from '@nestjs/common';
import { AuditoriaService } from './auditoria.service';
import { CrearAuditoriaDto } from './dto/crear-auditoria.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';
import { ModuloAuditoria } from './entities/auditoria.entity';

@Controller('auditoria')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditoriaController {

  constructor(private readonly auditoriaService: AuditoriaService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR)
  findAll(@Query('limite') limite?: number) {
    return this.auditoriaService.findAll(limite || 50);
  }

  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR)
  getResumen() {
    return this.auditoriaService.getResumen();
  }

  @Get('usuario')
  @Roles(RolUsuario.ADMINISTRADOR)
  findByUsuario(@Query('nombre') nombre: string) {
    return this.auditoriaService.findByUsuario(nombre);
  }

  @Get('modulo')
  @Roles(RolUsuario.ADMINISTRADOR)
  findByModulo(@Query('nombre') nombre: ModuloAuditoria) {
    return this.auditoriaService.findByModulo(nombre);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  create(@Body() dto: CrearAuditoriaDto) {
    return this.auditoriaService.create(dto);
  }
}