import {
  Injectable, NotFoundException,
  ConflictException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Usuario } from './entities/usuario.entity';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';

@Injectable()
export class UsuariosService {

  constructor(
    @InjectRepository(Usuario)
    private usuarioRepo: Repository<Usuario>,
  ) {}

  async findAll(): Promise<Omit<Usuario, 'password'>[]> {
    const usuarios = await this.usuarioRepo.find({
      order: { fechaRegistro: 'DESC' }
    });
    return usuarios.map(({ password, ...u }) => u);
  }

  async findOne(id: number): Promise<Omit<Usuario, 'password'>> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    const { password, ...resultado } = usuario;
    return resultado;
  }

  async create(dto: CrearUsuarioDto): Promise<Omit<Usuario, 'password'>> {
    const emailExiste = await this.usuarioRepo.findOne({
      where: { email: dto.email }
    });
    if (emailExiste) {
      throw new ConflictException('El correo ya esta registrado');
    }

    const ciExiste = await this.usuarioRepo.findOne({
      where: { ci: dto.ci }
    });
    if (ciExiste) {
      throw new ConflictException('El carnet de identidad ya esta registrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const usuario = this.usuarioRepo.create({
      ...dto,
      password: passwordHash,
    });

    const guardado = await this.usuarioRepo.save(usuario);
    const { password, ...resultado } = guardado;
    return resultado;
  }

  async update(
    id: number,
    dto: ActualizarUsuarioDto
  ): Promise<Omit<Usuario, 'password'>> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }

    if (dto.password) {
      dto.password = await bcrypt.hash(dto.password, 10);
    }

    Object.assign(usuario, dto);
    const guardado = await this.usuarioRepo.save(usuario);
    const { password, ...resultado } = guardado;
    return resultado;
  }

  async toggleEstado(id: number): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    usuario.activo = !usuario.activo;
    await this.usuarioRepo.save(usuario);
    return {
      mensaje: `Usuario ${usuario.activo ? 'activado' : 'desactivado'} correctamente`
    };
  }

  async remove(id: number): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    await this.usuarioRepo.remove(usuario);
    return { mensaje: 'Usuario eliminado correctamente' };
  }
}