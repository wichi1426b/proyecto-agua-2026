import {
  Controller, Get, Post, Put, Patch,
  Delete, Body, Param, ParseIntPipe,
  UseGuards, Request
} from '@nestjs/common';
import { UsuariosService } from './usuarios.service';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from './entities/usuario.entity';

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsuariosController {

  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  @Roles(RolUsuario.ADMINISTRADOR)
  findAll() {
    return this.usuariosService.findAll();
  }

  @Get(':id')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.OPERADOR)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usuariosService.findOne(id);
  }

  @Post()
  @Roles(RolUsuario.ADMINISTRADOR)
  create(@Body() dto: CrearUsuarioDto) {
    return this.usuariosService.create(dto);
  }

  @Put(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarUsuarioDto,
    @Request() req: any,
  ) {
    return this.usuariosService.update(id, dto, req.user.id);
  }

  @Patch(':id/estado')
  @Roles(RolUsuario.ADMINISTRADOR)
  toggleEstado(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.usuariosService.toggleEstado(id, req.user.id);
  }

  @Patch(':id/aprobar')
  @Roles(RolUsuario.ADMINISTRADOR)
  aprobar(@Param('id', ParseIntPipe) id: number) {
    return this.usuariosService.aprobar(id);
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMINISTRADOR)
  remove(@Param('id', ParseIntPipe) id: number, @Request() req: any) {
    return this.usuariosService.remove(id, req.user.id);
  }
}