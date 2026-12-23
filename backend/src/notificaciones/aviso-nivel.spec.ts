import { NotificacionesService } from './notificaciones.service';

// Repos y correo en memoria: comprueba a quien se avisa y con que mensaje
function crear(opts: { domicilios: any[]; usuarios: any[]; apagados?: number[] }) {
  const enviados: any[] = [];
  const qb: any = {
    where: () => qb, andWhere: () => qb,
    getMany: async () => opts.domicilios,
  };
  const domicilioRepo: any = { createQueryBuilder: () => qb };
  const usuarioRepo: any = { find: async () => opts.usuarios };
  const prefRepo: any = { find: async () => (opts.apagados || []).map((usuarioId) => ({ usuarioId })) };
  const notificacionRepo: any = { create: (x: any) => x, save: async (x: any) => x };
  const correo: any = { enviar: async (m: any) => { enviados.push(m); return { estado: 'enviado' }; } };
  const servicio = new NotificacionesService(
    usuarioRepo, domicilioRepo, {} as any, notificacionRepo, prefRepo, correo);
  return { servicio, enviados };
}

const tanque: any = { nombre: 'Tanque Casa', zona: 'Zona Norte', estado: 'minimo', nivelActual: 30 };
const cliente = { id: 1, nombre: 'Ana', apellido: 'Paz', email: 'ana@x.com' };

describe('avisarNivel', () => {
  it('avisa al cliente con el tanque asignado cuando el nivel baja', async () => {
    const { servicio, enviados } = crear({ domicilios: [{ usuarioId: 1, tanqueAsignado: 'Tanque Casa | Otro' }], usuarios: [cliente] });
    await servicio.avisarNivel(tanque, 'optimo');
    expect(enviados).toHaveLength(1);
    expect(enviados[0].para).toBe('ana@x.com');
    expect(enviados[0].asunto).toContain('nivel bajo');
  });

  it('no avisa si el estado no cambio', async () => {
    const { servicio, enviados } = crear({ domicilios: [{ usuarioId: 1, tanqueAsignado: 'Tanque Casa | Otro' }], usuarios: [cliente] });
    await servicio.avisarNivel(tanque, 'minimo');
    expect(enviados).toHaveLength(0);
  });

  it('respeta a quien desactivo los correos', async () => {
    const { servicio, enviados } = crear({ domicilios: [{ usuarioId: 1, tanqueAsignado: 'Tanque Casa | Otro' }], usuarios: [cliente], apagados: [1] });
    await servicio.avisarNivel({ ...tanque, estado: 'critico', nivelActual: 10 }, 'minimo');
    expect(enviados).toHaveLength(0);
  });

  it('no avisa a nadie si el tanque no esta asignado a ningun domicilio', async () => {
    const { servicio, enviados } = crear({ domicilios: [], usuarios: [] });
    await servicio.avisarNivel(tanque, null);
    expect(enviados).toHaveLength(0);
  });
});
