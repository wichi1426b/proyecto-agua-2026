import {
  Injectable, UnauthorizedException,
  ConflictException, BadRequestException, ForbiddenException, Logger
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';

@Injectable()
export class AuthService {

  constructor(
    @InjectRepository(Usuario)
    private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Buscar usuario por email
    const usuario = await this.usuarioRepo.findOne({
      where: { email, activo: true }
    });

    if (!usuario) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Verificar password con bcrypt
    const passwordValido = await bcrypt.compare(password, usuario.password);
    if (!passwordValido) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Actualizar ultimo acceso
    usuario.ultimoAcceso = new Date();
    await this.usuarioRepo.save(usuario);

    // Generar JWT
    const payload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombre: usuario.nombre,
    };

    const token = this.jwtService.sign(payload);

    return {
      access_token: token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        email: usuario.email,
        rol: usuario.rol,
        zona: usuario.zona,
      }
    };
  }

  async registro(registroDto: RegistroDto) {
    const { email, ci, password, codigoInvitacion, direccion, latitud, longitud, ...resto } = registroDto;

    // Control de acceso al registro (demo en linea): cerrado o con codigo de invitacion
    if (this.configService.get<string>('REGISTRO_ABIERTO') === 'false') {
      throw new ForbiddenException('El registro esta cerrado por el momento');
    }
    const codigoRequerido = this.configService.get<string>('REGISTRO_CODIGO_INVITACION');
    if (codigoRequerido && codigoInvitacion?.trim() !== codigoRequerido) {
      throw new ForbiddenException('Codigo de invitacion invalido');
    }

    // Verificar email unico
    const emailExiste = await this.usuarioRepo.findOne({ where: { email } });
    if (emailExiste) {
      throw new ConflictException('El correo electronico ya esta registrado');
    }

    // Verificar CI unico
    const ciExiste = await this.usuarioRepo.findOne({ where: { ci } });
    if (ciExiste) {
      throw new ConflictException('El carnet de identidad ya esta registrado');
    }

    // Hash de la contrasena con bcrypt
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Crear usuario
    const usuario = this.usuarioRepo.create({
      email,
      ci,
      password: passwordHash,
      rol: RolUsuario.USUARIO, // el registro publico nunca puede elegir rol
      ...resto,
    });

    const usuarioGuardado = await this.usuarioRepo.save(usuario);

    // Guardar el domicilio declarado para la vista del cliente
    if (direccion && usuarioGuardado.zona) {
      await this.domicilioRepo.save(this.domicilioRepo.create({
        usuarioId: usuarioGuardado.id,
        nombre: usuarioGuardado.nombre,
        apellido: usuarioGuardado.apellido,
        ci,
        email,
        telefono: usuarioGuardado.telefono,
        zona: usuarioGuardado.zona,
        direccion,
        latitud,
        longitud,
      }));
    }

    // Retornar sin password
    const { password: _, ...resultado } = usuarioGuardado;
    return resultado;
  }

  async validarUsuario(id: number): Promise<Usuario> {
    const usuario = await this.usuarioRepo.findOne({
      where: { id, activo: true }
    });
    if (!usuario) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    return usuario;
  }

  async crearAdminInicial(): Promise<void> {
    type Cuenta = { nombre: string; apellido: string; ci: string; email: string; password: string; rol: RolUsuario };
    let cuentas: Cuenta[];

    if (this.configService.get<string>('NODE_ENV') === 'production') {
      // Produccion: sin cuentas demo. El admin se define por variables de entorno.
      const email = this.configService.get<string>('ADMIN_EMAIL');
      const password = this.configService.get<string>('ADMIN_PASSWORD');
      if (!email || !password) {
        this.logger.warn('Produccion: define ADMIN_EMAIL y ADMIN_PASSWORD para crear el administrador inicial');
        return;
      }
      cuentas = [{ nombre: 'Administrador', apellido: 'Sistema', ci: '0000001',
        email, password, rol: RolUsuario.ADMINISTRADOR }];
    } else {
      // Desarrollo: cuentas demo
      cuentas = [
        { nombre: 'Administrador', apellido: 'Sistema', ci: '0000001',
          email: 'admin@aquamonitor.bo', password: 'Admin123456', rol: RolUsuario.ADMINISTRADOR },
        { nombre: 'Operador', apellido: 'Demo', ci: '0000002',
          email: 'operador@aquamonitor.bo', password: 'Operador123456', rol: RolUsuario.OPERADOR },
        { nombre: 'Usuario', apellido: 'Demo', ci: '0000003',
          email: 'usuario@aquamonitor.bo', password: 'Usuario123456', rol: RolUsuario.USUARIO },
      ];
    }

    for (const c of cuentas) {
      const existe = await this.usuarioRepo.findOne({ where: { email: c.email } });
      if (existe) continue;
      const { password, ...datos } = c;
      await this.usuarioRepo.save(this.usuarioRepo.create({
        ...datos,
        password: await bcrypt.hash(password, 10),
        activo: true,
      }));
      this.logger.log(`Cuenta inicial creada: ${c.email}`);
    }
  }
}
