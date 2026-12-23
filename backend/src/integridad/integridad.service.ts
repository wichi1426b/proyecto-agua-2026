import { listaTanques, unirTanques } from '../domicilios/tanques-domicilio';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario, RolUsuario } from '../usuarios/entities/usuario.entity';
import { Domicilio } from '../domicilios/entities/domicilio.entity';
import { Tanque, TipoTanque } from '../tanques/entities/tanque.entity';
import { CalidadAgua } from '../calidad/entities/calidad.entity';
import { Lectura } from '../iot/entities/lectura.entity';
import { Dispositivo } from '../iot/entities/dispositivo.entity';
import { Notificacion } from '../notificaciones/entities/notificacion.entity';
import { PreferenciaNotificacion } from '../notificaciones/entities/preferencia-notificacion.entity';

export interface GrupoIntegridad {
  clave: string;
  titulo: string;
  descripcion: string;
  total: number;
  // true: se puede limpiar sin riesgo con el boton. false: lo decide el administrador.
  limpiable: boolean;
  items: string[];
}

const MUESTRA = 50;

@Injectable()
export class IntegridadService {

  constructor(
    @InjectRepository(Usuario) private usuarioRepo: Repository<Usuario>,
    @InjectRepository(Domicilio) private domicilioRepo: Repository<Domicilio>,
    @InjectRepository(Tanque) private tanqueRepo: Repository<Tanque>,
    @InjectRepository(CalidadAgua) private calidadRepo: Repository<CalidadAgua>,
    @InjectRepository(Lectura) private lecturaRepo: Repository<Lectura>,
    @InjectRepository(Dispositivo) private dispositivoRepo: Repository<Dispositivo>,
    @InjectRepository(Notificacion) private notificacionRepo: Repository<Notificacion>,
    @InjectRepository(PreferenciaNotificacion) private preferenciaRepo: Repository<PreferenciaNotificacion>,
  ) {}

  private grupo(clave: string, titulo: string, descripcion: string, limpiable: boolean,
                items: string[], total = items.length): GrupoIntegridad {
    return { clave, titulo, descripcion, limpiable, total, items: items.slice(0, MUESTRA) };
  }

  private nombreDom(d: Domicilio): string {
    return `${d.nombre} ${d.apellido} — ${d.direccion} (${d.zona})`;
  }

  /** Cuenta y lista los registros de una tabla cuyo tanqueId ya no existe */
  private async huerfanosDeTanque(repo: Repository<any>, alias: string, etiqueta: (r: any) => string) {
    const qb = () => repo.createQueryBuilder(alias)
      .where(`${alias}.tanqueId IS NOT NULL AND ${alias}.tanqueId > 0`)
      .andWhere(`${alias}.tanqueId NOT IN (SELECT id FROM tanques)`);
    const total = await qb().getCount();
    const muestra = await qb().take(MUESTRA).getMany();
    return { total, items: muestra.map(etiqueta) };
  }

  private async huerfanosDeUsuario(repo: Repository<any>, alias: string) {
    const qb = () => repo.createQueryBuilder(alias)
      .where(`${alias}.usuarioId NOT IN (SELECT id FROM usuarios)`);
    return { total: await qb().getCount(), items: (await qb().take(MUESTRA).getMany()).map((r: any) => `#${r.id} (usuario ${r.usuarioId})`) };
  }

  async reporte() {
    const usuarios = await this.usuarioRepo.find();
    const domicilios = await this.domicilioRepo.find();
    const tanques = await this.tanqueRepo.find();
    const idsUsuario = new Set(usuarios.map((u) => u.id));
    const nombresTanque = new Set(tanques.map((t) => t.nombre));

    const clientes = usuarios.filter((u) => u.rol === RolUsuario.USUARIO);
    const domDeUsuario = new Map<number, Domicilio[]>();
    domicilios.forEach((d) => {
      if (d.usuarioId) domDeUsuario.set(d.usuarioId, [...(domDeUsuario.get(d.usuarioId) || []), d]);
    });

    const clientesSinDomicilio = clientes.filter((u) => !domDeUsuario.has(u.id));
    const clientesSinTanque = clientes.filter((u) => {
      const ds = domDeUsuario.get(u.id);
      return !!ds && !ds.some((d) => listaTanques(d.tanqueAsignado).some((n) => nombresTanque.has(n)));
    });
    const domiciliosSinCuenta = domicilios.filter((d) => !d.usuarioId || !idsUsuario.has(d.usuarioId));
    const tanqueInexistente = domicilios.filter((d) => listaTanques(d.tanqueAsignado).some((n) => !nombresTanque.has(n)));
    const usados = new Set(domicilios.flatMap((d) => listaTanques(d.tanqueAsignado)));
    const tanquesLibres = tanques.filter((t) => t.tipo === TipoTanque.DOMICILIARIO && !usados.has(t.nombre));

    const mediciones = await this.huerfanosDeTanque(this.calidadRepo, 'c', (r) => `Medición #${r.id} del tanque #${r.tanqueId} (ya no existe)`);
    const lecturas = await this.huerfanosDeTanque(this.lecturaRepo, 'l', (r) => `Lectura #${r.id} del tanque #${r.tanqueId} (ya no existe)`);
    const dispositivos = await this.huerfanosDeTanque(this.dispositivoRepo, 'd', (r) => `${r.nombre} (tanque #${r.tanqueId} ya no existe)`);
    const avisos = await this.huerfanosDeUsuario(this.notificacionRepo, 'n');
    const preferencias = await this.huerfanosDeUsuario(this.preferenciaRepo, 'p');

    const grupos: GrupoIntegridad[] = [
      this.grupo('domicilios_tanque_inexistente', 'Domicilios con un tanque que ya no existe',
        'El domicilio dice que lo abastece un tanque que fue eliminado o renombrado.', true,
        tanqueInexistente.map((d) => `${this.nombreDom(d)} → "${d.tanqueAsignado}"`)),
      this.grupo('mediciones_huerfanas', 'Mediciones de calidad de tanques eliminados',
        'Mediciones guardadas cuyo tanque ya no existe.', true, mediciones.items, mediciones.total),
      this.grupo('lecturas_huerfanas', 'Lecturas de sensores de tanques eliminados',
        'Lecturas IoT cuyo tanque ya no existe.', true, lecturas.items, lecturas.total),
      this.grupo('dispositivos_huerfanos', 'Dispositivos que apuntan a un tanque eliminado',
        'Se desvinculan del tanque (no se borran).', true, dispositivos.items, dispositivos.total),
      this.grupo('avisos_huerfanos', 'Avisos por correo de usuarios eliminados',
        'Historial de avisos de cuentas que ya no existen.', true, avisos.items, avisos.total),
      this.grupo('preferencias_huerfanas', 'Preferencias de usuarios eliminados',
        'Preferencias de aviso de cuentas que ya no existen.', true, preferencias.items, preferencias.total),
      this.grupo('domicilios_sin_cuenta', 'Domicilios sin cuenta de usuario',
        'Domicilios registrados que no pertenecen a ningún usuario existente (por ejemplo, de alguien que se eliminó). Revísalos y elimina los que no correspondan desde Domicilios.', false,
        domiciliosSinCuenta.map((d) => `${this.nombreDom(d)}${d.tanqueAsignado ? ' · tanque: ' + d.tanqueAsignado : ''}`)),
      this.grupo('clientes_sin_domicilio', 'Clientes sin domicilio',
        'Cuentas de cliente que todavía no registraron su domicilio.', false,
        clientesSinDomicilio.map((u) => `${u.nombre} ${u.apellido} — ${u.email}`)),
      this.grupo('clientes_sin_tanque', 'Clientes con domicilio pero sin tanque asignado',
        'No ven ningún tanque ni reciben avisos hasta que se les asigne uno.', false,
        clientesSinTanque.map((u) => `${u.nombre} ${u.apellido} — ${u.email}`)),
      this.grupo('tanques_libres', 'Tanques domiciliarios sin domicilio',
        'Tanques que no abastecen a ningún domicilio.', false,
        tanquesLibres.map((t) => `${t.nombre} (${t.zona})`)),
    ];

    return {
      generado: new Date(),
      resumen: {
        usuarios: usuarios.length, domicilios: domicilios.length, tanques: tanques.length,
        gruposConProblemas: grupos.filter((g) => g.total > 0).length,
        limpiables: grupos.filter((g) => g.limpiable).reduce((a, g) => a + g.total, 0),
      },
      grupos,
    };
  }

  /** Borra o desvincula solo lo que ya no tiene a qué estar asociado */
  async limpiar() {
    const huerfanoTanque = (alias: string) => `${alias}.tanqueId NOT IN (SELECT id FROM tanques)`;

    const mediciones = await this.calidadRepo.createQueryBuilder().delete()
      .where('tanqueId IS NOT NULL AND tanqueId > 0 AND tanqueId NOT IN (SELECT id FROM tanques)').execute();
    const lecturas = await this.lecturaRepo.createQueryBuilder().delete()
      .where('tanqueId IS NOT NULL AND tanqueId > 0 AND tanqueId NOT IN (SELECT id FROM tanques)').execute();
    const avisos = await this.notificacionRepo.createQueryBuilder().delete()
      .where('usuarioId NOT IN (SELECT id FROM usuarios)').execute();
    const preferencias = await this.preferenciaRepo.createQueryBuilder().delete()
      .where('usuarioId NOT IN (SELECT id FROM usuarios)').execute();
    const dispositivos = await this.dispositivoRepo.createQueryBuilder().update()
      .set({ tanqueId: null as any, tanque: '(tanque eliminado)', estado: 'offline' as any })
      .where('tanqueId IS NOT NULL AND tanqueId > 0 AND tanqueId NOT IN (SELECT id FROM tanques)').execute();
    // Quita de cada domicilio solo los tanques que ya no existen
    const nombresVivos = new Set((await this.tanqueRepo.find()).map((t) => t.nombre));
    const conTanque = await this.domicilioRepo.createQueryBuilder('d')
      .where('d.tanqueAsignado IS NOT NULL').getMany();
    let domiciliosTocados = 0;
    for (const d of conTanque) {
      const vivos = listaTanques(d.tanqueAsignado).filter((n) => nombresVivos.has(n));
      if (vivos.length !== listaTanques(d.tanqueAsignado).length) {
        d.tanqueAsignado = unirTanques(vivos) as any;
        await this.domicilioRepo.save(d);
        domiciliosTocados++;
      }
    }
    const domicilios = { affected: domiciliosTocados };
    void huerfanoTanque;

    const n = (r: { affected?: number | null }) => r.affected ?? 0;
    return {
      mensaje: 'Limpieza terminada',
      eliminadas: {
        mediciones: n(mediciones), lecturas: n(lecturas),
        avisos: n(avisos), preferencias: n(preferencias),
      },
      desvinculados: { dispositivos: n(dispositivos), domicilios: n(domicilios) },
    };
  }
}
