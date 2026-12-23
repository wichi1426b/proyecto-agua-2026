import { listaTanques } from '../domicilios/tanques-domicilio';
import {
  Injectable, NotFoundException,
  ConflictException, BadRequestException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Usuario, RolUsuario } from './entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Notificacion } from '../notificaciones/entities/notificacion.entity';
import { PreferenciaNotificacion } from '../notificaciones/entities/preferencia-notificacion.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { CrearUsuarioDto } from './dto/crear-usuario.dto';
import { ActualizarUsuarioDto } from './dto/actualizar-usuario.dto';

@Injectable()
export class UsuariosService {

  constructor(
    @InjectRepository(Usuario)
    private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Notificacion)
    private notificacionRepo: Repository<Notificacion>,
    @InjectRepository(PreferenciaNotificacion)
    private preferenciaRepo: Repository<PreferenciaNotificacion>,
    private notificaciones?: NotificacionesService,
  ) {}

  /** No dejar el sistema sin ningun administrador activo */
  private async verificarUltimoAdmin(usuario: Usuario): Promise<void> {
    if (usuario.rol !== RolUsuario.ADMINISTRADOR || !usuario.activo) return;
    const otros = await this.usuarioRepo.count({
      where: { rol: RolUsuario.ADMINISTRADOR, activo: true, id: Not(usuario.id) },
    });
    if (otros === 0) {
      throw new BadRequestException('Es el unico administrador activo: crea otro antes de cambiarlo, desactivarlo o eliminarlo.');
    }
  }

  /** Correo y carnet no pueden repetirse con otra cuenta */
  private async verificarDuplicados(id: number, dto: { email?: string; ci?: string }): Promise<void> {
    if (dto.email) {
      const otro = await this.usuarioRepo.findOne({ where: { email: dto.email, id: Not(id) } });
      if (otro) throw new ConflictException('Ese correo ya pertenece a otra cuenta');
    }
    if (dto.ci) {
      const otro = await this.usuarioRepo.findOne({ where: { ci: dto.ci, id: Not(id) } });
      if (otro) throw new ConflictException('Ese carnet de identidad ya pertenece a otra cuenta');
    }
  }

  async findAll(): Promise<Omit<Usuario, 'password' | 'asignarCodigoAcceso'>[]> {
    const usuarios = await this.usuarioRepo.find({
      order: { fechaRegistro: 'DESC' }
    });
    return usuarios.map(({ password, ...u }) => u);
  }

  async findOne(id: number): Promise<Omit<Usuario, 'password' | 'asignarCodigoAcceso'>> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    const { password, ...resultado } = usuario;
    return resultado;
  }

  async create(dto: CrearUsuarioDto): Promise<Omit<Usuario, 'password' | 'asignarCodigoAcceso'>> {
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
    dto: ActualizarUsuarioDto,
    actorId?: number,
  ): Promise<Omit<Usuario, 'password' | 'asignarCodigoAcceso'>> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }

    await this.verificarDuplicados(id, dto);

    const pierdeAdmin = (dto.rol !== undefined && dto.rol !== usuario.rol) || dto.activo === false;
    if (pierdeAdmin) {
      if (id === actorId) {
        throw new BadRequestException('No puedes cambiar tu propio rol ni desactivar tu propia cuenta.');
      }
      await this.verificarUltimoAdmin(usuario);
    }

    if (dto.password) {
      dto.password = await bcrypt.hash(dto.password, 10);
    }

    Object.assign(usuario, dto);
    const guardado = await this.usuarioRepo.save(usuario);
    const { password, ...resultado } = guardado;
    return resultado;
  }

  /** Aprueba una cuenta que se registro sola y la deja activa */
  async aprobar(id: number): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    usuario.pendienteAprobacion = false;
    usuario.activo = true;
    await this.usuarioRepo.save(usuario);
    this.notificaciones?.enviarAviso(usuario, 'aprobada', 'AquaMonitor: validamos tu solicitud', [
      'Validamos tu domicilio. Personal tecnico se comunicara contigo para programar la instalacion del sistema de monitoreo.',
      'Cuando se instale, veras el estado de tu agua y el nivel de tu tanque al ingresar a AquaMonitor.',
    ]).catch(() => undefined);
    return { mensaje: 'Cuenta aprobada correctamente' };
  }

  async toggleEstado(id: number, actorId?: number): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    if (usuario.activo) {
      if (id === actorId) throw new BadRequestException('No puedes desactivar tu propia cuenta.');
      await this.verificarUltimoAdmin(usuario);
    }
    usuario.activo = !usuario.activo;
    // Activarla a mano equivale a aprobarla
    if (usuario.activo) usuario.pendienteAprobacion = false;
    await this.usuarioRepo.save(usuario);
    return {
      mensaje: `Usuario ${usuario.activo ? 'activado' : 'desactivado'} correctamente`
    };
  }

  async remove(id: number, actorId?: number): Promise<{ mensaje: string }> {
    const usuario = await this.usuarioRepo.findOne({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario #${id} no encontrado`);
    }
    if (id === actorId) {
      throw new BadRequestException('No puedes eliminar tu propia cuenta.');
    }
    await this.verificarUltimoAdmin(usuario);

    // Nada de lo suyo debe quedar suelto: se va con su domicilio (y por tanto
    // el tanque asignado queda libre), sus avisos y sus preferencias.
    const domicilios = await this.domicilioRepo.find({ where: { usuarioId: id } });
    const tanquesLiberados = domicilios.flatMap((d) => listaTanques(d.tanqueAsignado));
    if (domicilios.length) await this.domicilioRepo.remove(domicilios);
    await this.notificacionRepo.delete({ usuarioId: id });
    await this.preferenciaRepo.delete({ usuarioId: id });
    await this.usuarioRepo.remove(usuario);

    const partes = [`Usuario ${usuario.nombre} ${usuario.apellido} eliminado.`];
    if (domicilios.length) {
      partes.push(`También se eliminó su domicilio (${domicilios.map((d) => d.direccion).join('; ')}).`);
    }
    if (tanquesLiberados.length) {
      partes.push(`Tanque liberado: ${tanquesLiberados.join(', ')}.`);
    }
    partes.push('Se borraron sus avisos y preferencias.');
    return { mensaje: partes.join(' ') };
  }
}