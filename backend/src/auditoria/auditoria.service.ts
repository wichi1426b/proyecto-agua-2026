import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Auditoria, AccionAuditoria, ModuloAuditoria
} from './entities/auditoria.entity';
import { CrearAuditoriaDto } from './dto/crear-auditoria.dto';

@Injectable()
export class AuditoriaService {

  constructor(
    @InjectRepository(Auditoria)
    private auditoriaRepo: Repository<Auditoria>,
  ) {}

  async findAll(limite: number = 50): Promise<Auditoria[]> {
    return this.auditoriaRepo.find({
      order: { fechaAccion: 'DESC' },
      take: limite,
    });
  }

  async findByUsuario(usuario: string): Promise<Auditoria[]> {
    return this.auditoriaRepo.find({
      where: { usuario },
      order: { fechaAccion: 'DESC' },
      take: 20,
    });
  }

  async findByModulo(modulo: ModuloAuditoria): Promise<Auditoria[]> {
    return this.auditoriaRepo.find({
      where: { modulo },
      order: { fechaAccion: 'DESC' },
      take: 30,
    });
  }

  async create(dto: CrearAuditoriaDto): Promise<Auditoria> {
    const registro = this.auditoriaRepo.create(dto);
    return this.auditoriaRepo.save(registro);
  }

  async registrar(
    usuario: string,
    rol: string,
    accion: AccionAuditoria,
    modulo: ModuloAuditoria,
    detalle: string,
    ip?: string,
    email?: string,
  ): Promise<void> {
    const registro = this.auditoriaRepo.create({
      usuario,
      email,
      rol,
      accion,
      modulo,
      detalle,
      ip,
      exitoso: true,
    });
    await this.auditoriaRepo.save(registro);
  }

  async getResumen() {
    const todas = await this.auditoriaRepo.find({
      order: { fechaAccion: 'DESC' },
      take: 200,
    });

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const accionesHoy = todas.filter(
      a => new Date(a.fechaAccion) >= hoy
    ).length;

    const loginsFallidos = todas.filter(
      a => a.accion === AccionAuditoria.LOGIN && !a.exitoso
    ).length;

    const usuariosUnicos = new Set(todas.map(a => a.usuario)).size;

    const accionesPorModulo: Record<string, number> = {};
    todas.forEach(a => {
      accionesPorModulo[a.modulo] = (accionesPorModulo[a.modulo] || 0) + 1;
    });

    return {
      totalRegistros: todas.length,
      accionesHoy,
      loginsFallidos,
      usuariosUnicos,
      accionesPorModulo,
    };
  }

  async inicializarDatosDemo(): Promise<void> {
    const count = await this.auditoriaRepo.count();
    if (count > 0) return;

    const datosDemo = [
      {
        usuario: 'Administrador',
        email: 'admin@aquamonitor.bo',
        rol: 'administrador',
        accion: AccionAuditoria.LOGIN,
        modulo: ModuloAuditoria.AUTH,
        detalle: 'Inicio de sesion exitoso desde http://localhost:4200',
        ip: '127.0.0.1',
        exitoso: true,
      },
      {
        usuario: 'Administrador',
        email: 'admin@aquamonitor.bo',
        rol: 'administrador',
        accion: AccionAuditoria.CREAR,
        modulo: ModuloAuditoria.TANQUES,
        detalle: 'Creo Tanque Principal Norte — Zona Norte — capacidad: 50000L',
        ip: '127.0.0.1',
        exitoso: true,
      },
      {
        usuario: 'Administrador',
        email: 'admin@aquamonitor.bo',
        rol: 'administrador',
        accion: AccionAuditoria.SIMULAR_LECTURA,
        modulo: ModuloAuditoria.IOT,
        detalle: 'Simulo lectura IoT — Tanque 1 — nivel: 20% pH: 5.5',
        ip: '127.0.0.1',
        exitoso: true,
      },
      {
        usuario: 'Sistema',
        email: null,
        rol: 'sistema',
        accion: AccionAuditoria.ATENDER_ALERTA,
        modulo: ModuloAuditoria.ALERTAS,
        detalle: 'Alerta critica generada automaticamente — pH 5.5 fuera de rango DS 24176',
        ip: '127.0.0.1',
        exitoso: true,
      },
      {
        usuario: 'Administrador',
        email: 'admin@aquamonitor.bo',
        rol: 'administrador',
        accion: AccionAuditoria.GENERAR_REPORTE,
        modulo: ModuloAuditoria.REPORTES,
        detalle: 'Genero reporte PDF general del sistema AquaMonitor',
        ip: '127.0.0.1',
        exitoso: true,
      },
      {
        usuario: 'Administrador',
        email: 'admin@aquamonitor.bo',
        rol: 'administrador',
        accion: AccionAuditoria.CREAR,
        modulo: ModuloAuditoria.DOMICILIOS,
        detalle: 'Registro nuevo domicilio — Juan Mamani — Zona Norte',
        ip: '127.0.0.1',
        exitoso: true,
      },
    ];

    for (const d of datosDemo) {
      await this.auditoriaRepo.save(
        this.auditoriaRepo.create(d as any)
      );
    }

    console.log('Datos de auditoria inicializados');
  }
}