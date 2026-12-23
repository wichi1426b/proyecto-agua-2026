import {
  Injectable, UnauthorizedException,
  ConflictException, BadRequestException, ForbiddenException,
  NotFoundException, Logger
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';
import { ActivarCodigoDto } from './dto/activar-codigo.dto';
import { AlertasService } from '../alertas/alertas.service';
import { CategoriaAlerta, TipoAlerta } from '../alertas/entities/alerta.entity';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { generarCodigoAcceso, normalizarCodigo } from '../usuarios/codigo-acceso';

@Injectable()
export class AuthService {

  constructor(
    @InjectRepository(Usuario)
    private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio)
    private domicilioRepo: Repository<Domicilio>,
    private jwtService: JwtService,
    private configService: ConfigService,
    private alertas: AlertasService,
    private notificaciones: NotificacionesService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Buscar usuario por email
    const usuario = await this.usuarioRepo.findOne({ where: { email } });

    if (!usuario) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Verificar password con bcrypt
    const passwordValido = await bcrypt.compare(password, usuario.password);
    if (!passwordValido) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Solo quien conoce la contrasena sabe el estado de su cuenta
    if (!usuario.activo) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Actualizar ultimo acceso
    usuario.ultimoAcceso = new Date();
    await this.usuarioRepo.save(usuario);

    return this.emitirSesion(usuario);
  }

  private emitirSesion(usuario: Usuario) {
    const payload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.rol,
      nombre: usuario.nombre,
    };
    return {
      access_token: this.jwtService.sign(payload),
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

  private async buscarPorCodigo(codigo: string): Promise<Usuario> {
    const limpio = normalizarCodigo(codigo);
    const usuario = limpio
      ? await this.usuarioRepo.findOne({ where: { codigoAcceso: limpio } })
      : null;
    if (!usuario || !usuario.activo) {
      throw new NotFoundException('Ese codigo no existe o la cuenta esta desactivada. Revisalo o pidelo al administrador.');
    }
    return usuario;
  }

  /** Dice a quien pertenece un codigo, sin revelar datos sensibles */
  async validarCodigo(codigo: string) {
    const usuario = await this.buscarPorCodigo(codigo);
    const [local, dominio] = usuario.email.split('@');
    return {
      valido: true,
      nombre: `${usuario.nombre} ${usuario.apellido}`,
      email: `${local.slice(0, 2)}***@${dominio}`,
      yaActivada: !!usuario.ultimoAcceso,
    };
  }

  /** El cliente con codigo elige su contrasena y entra directo (una sola vez) */
  async activarConCodigo(dto: ActivarCodigoDto) {
    const usuario = await this.buscarPorCodigo(dto.codigo);
    if (usuario.ultimoAcceso) {
      throw new ConflictException('Esta cuenta ya fue activada. Inicia sesion con tu correo y contrasena.');
    }
    usuario.password = await bcrypt.hash(dto.password, 10);
    usuario.ultimoAcceso = new Date();
    await this.usuarioRepo.save(usuario);
    return this.emitirSesion(usuario);
  }

  /** Da codigo a las cuentas creadas antes de existir esta funcion */
  async asignarCodigosFaltantes(): Promise<void> {
    const sinCodigo = await this.usuarioRepo.find({ where: { codigoAcceso: IsNull() } });
    for (const u of sinCodigo) {
      u.codigoAcceso = generarCodigoAcceso();
      await this.usuarioRepo.save(u);
    }
    if (sinCodigo.length) this.logger.log(`Codigos de acceso asignados: ${sinCodigo.length}`);
  }

  async registro(registroDto: RegistroDto) {
    const { email, ci, password, direccion, latitud, longitud, ...resto } = registroDto;

    // Control de acceso al registro (demo en linea)
    if (this.configService.get<string>('REGISTRO_ABIERTO') === 'false') {
      throw new ForbiddenException('El registro esta cerrado por el momento');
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
      // El auto-registro puede entrar, pero queda en espera: el administrador
      // debe validar el domicilio y coordinar la instalacion
      pendienteAprobacion: true,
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

    // Avisar al personal y confirmar al cliente (nunca debe romper el registro)
    this.alertas.avisarPersonal({
      tipo: TipoAlerta.INFO,
      categoria: CategoriaAlerta.SOLICITUD,
      mensaje: `Nueva solicitud de instalacion: ${usuarioGuardado.nombre} ${usuarioGuardado.apellido}`,
      detalle: `${direccion || 'Sin direccion'} — ${usuarioGuardado.zona || 'sin zona'}. Validar domicilio y programar instalacion.`,
      zona: usuarioGuardado.zona || '—',
    });
    this.notificaciones.enviarAviso(usuarioGuardado, 'solicitud', 'AquaMonitor: recibimos tu solicitud', [
      'Recibimos tu solicitud de instalacion. El administrador validara tu domicilio y personal tecnico ira a instalar el sistema de monitoreo en tu casa.',
      'Mientras tanto puedes ingresar a AquaMonitor; veras tu servicio cuando se complete la instalacion.',
      `Tu codigo personal de acceso es ${usuarioGuardado.codigoAcceso}.`,
    ]).catch(() => undefined);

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
