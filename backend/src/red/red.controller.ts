import {
  Controller, Get, Post, Put, Patch,
  Delete, Body, Param, ParseIntPipe,
  UseGuards
} from '@nestjs/common';
import { RedService } from './red.service';
import { CrearSectorDto } from './dto/crear-sector.dto';
import { CrearFugaDto } from './dto/crear-fuga.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../usuarios/entities/usuario.entity';

@Controller('red')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RedController {

  constructor(private readonly redService: RedService) {}

  // RESUMEN
  @Get('resumen')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  getResumen() {
    return this.redService.getResumenRed();
  }

  // SECTORES
  @Get('sectores')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAllSectores() {
    return this.redService.findAllSectores();
  }

  @Get('sectores/:id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findSector(@Param('id', ParseIntPipe) id: number) {
    return this.redService.findSectorById(id);
  }

  @Post('sectores')
  @Roles(RolUsuario.ADMINISTRADOR)
  createSector(@Body() dto: CrearSectorDto) {
    return this.redService.createSector(dto);
  }

  @Put('sectores/:id')
  @Roles(RolUsuario.ADMINISTRADOR)
  updateSector(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Partial<CrearSectorDto>
  ) {
    return this.redService.updateSector(id, dto);
  }

  @Delete('sectores/:id')
  @Roles(RolUsuario.ADMINISTRADOR)
  deleteSector(@Param('id', ParseIntPipe) id: number) {
    return this.redService.deleteSector(id);
  }

  // FUGAS
  @Get('fugas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findAllFugas() {
    return this.redService.findAllFugas();
  }

  @Get('fugas/activas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findFugasActivas() {
    return this.redService.findFugasActivas();
  }

  @Post('fugas')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  createFuga(@Body() dto: CrearFugaDto) {
    return this.redService.createFuga(dto);
  }

  @Patch('fugas/:id/atender')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  atenderFuga(@Param('id', ParseIntPipe) id: number) {
    return this.redService.atenderFuga(id);
  }

  @Patch('fugas/:id/reparar')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  repararFuga(@Param('id', ParseIntPipe) id: number) {
    return this.redService.repararFuga(id);
  }

  @Delete('fugas/:id')
  @Roles(RolUsuario.ADMINISTRADOR)
  deleteFuga(@Param('id', ParseIntPipe) id: number) {
    return this.redService.deleteFuga(id);
  }
}