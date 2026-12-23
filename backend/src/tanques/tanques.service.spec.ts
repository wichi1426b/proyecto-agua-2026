import { ConflictException } from '@nestjs/common';
import { TanquesService } from './tanques.service';
import { TipoTanque } from './entities/tanque.entity';

// Repositorios en memoria suficientes para probar las reglas de asignacion
function crear(tanques: any[], domicilios: any[]) {
  let sigId = 100;
  const tanqueRepo: any = {
    create: (x: any) => ({ ...x }),
    save: async (x: any) => {
      if (!x.id) { x.id = ++sigId; tanques.push(x); }
      return x;
    },
    findOne: async ({ where }: any) =>
      tanques.find(t => (where.id ? t.id === where.id : t.nombre === where.nombre)) || null,
    remove: async (x: any) => { tanques.splice(tanques.indexOf(x), 1); },
  };
  const domicilioRepo: any = {
    findOne: async ({ where }: any) => domicilios.find(d => d.id === where.id) || null,
    findOneOrFail: async ({ where }: any) => domicilios.find(d => d.id === where.id),
    find: async ({ where }: any) =>
      domicilios.filter(d => d.tanqueAsignado === where.tanqueAsignado),
    save: async (x: any) => x,
    createQueryBuilder: () => {
      const qb: any = { where: () => qb, getMany: async () => domicilios.filter(d => d.tanqueAsignado) };
      return qb;
    },
    update: async (donde: any, cambios: any) => {
      domicilios.filter(d => d.tanqueAsignado === donde.tanqueAsignado)
        .forEach(d => Object.assign(d, cambios));
    },
  };
  const vacio: any = { delete: async () => ({ affected: 0 }), update: async () => ({}) };
  const avisos: any = { avisarNivel: async () => undefined };
  const alertas: any = { avisarPersonal: async () => undefined, borrarPorTanque: async () => 0 };
  return new TanquesService(tanqueRepo, domicilioRepo, vacio, vacio, vacio, avisos, alertas);
}

const base = {
  nombre: 'Tanque Casa', tipo: TipoTanque.DOMICILIARIO, zona: 'Zona Norte',
  direccion: 'Calle 1', capacidad: 1100,
};

describe('TanquesService - asignacion a domicilio', () => {
  it('al crear con domicilio lo vincula por nombre y lo marca instalado', async () => {
    const dom = { id: 1, zona: 'Zona Norte', tanqueAsignado: null, estado: 'pendiente' };
    const s = crear([], [dom]);
    await s.create({ ...base, domicilioId: 1 } as any);
    expect(dom.tanqueAsignado).toBe('Tanque Casa');
    expect(dom.estado).toBe('instalado');
  });

  it('rechaza un domicilio de otra zona', async () => {
    const s = crear([], [{ id: 1, zona: 'Zona Sur', tanqueAsignado: null }]);
    await expect(s.create({ ...base, domicilioId: 1 } as any)).rejects.toBeInstanceOf(ConflictException);
  });

  it('un tanque principal no se puede asignar a un domicilio', async () => {
    const s = crear([], [{ id: 1 }]);
    await expect(
      s.create({ ...base, tipo: TipoTanque.PRINCIPAL, domicilioId: 1 } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rechaza un nombre de tanque repetido', async () => {
    const s = crear([{ id: 5, nombre: 'Tanque Casa' }], []);
    await expect(s.create(base as any)).rejects.toBeInstanceOf(ConflictException);
  });

  it('al renombrar arrastra el nombre en los domicilios', async () => {
    const dom = { id: 1, tanqueAsignado: 'Tanque Casa', estado: 'instalado' };
    const tanque = { id: 5, ...base };
    const s = crear([tanque], [dom]);
    await s.update(5, { nombre: 'Tanque Casa 2' } as any);
    expect(dom.tanqueAsignado).toBe('Tanque Casa 2');
  });

  it('un domicilio puede tener varios tanques (hotel)', async () => {
    const dom = { id: 1, zona: 'Zona Norte', tanqueAsignado: null as any, estado: 'pendiente' };
    const s = crear([], [dom]);
    await s.create({ ...base, nombre: 'Hotel T1', domicilioId: 1 } as any);
    await s.create({ ...base, nombre: 'Hotel T2', domicilioId: 1 } as any);
    expect(dom.tanqueAsignado).toBe('Hotel T1 | Hotel T2');
  });

  it('al eliminar libera los domicilios que lo usaban', async () => {
    const dom = { id: 1, tanqueAsignado: 'Tanque Casa', estado: 'instalado' };
    const s = crear([{ id: 5, ...base }], [dom]);
    await s.remove(5);
    expect(dom.tanqueAsignado).toBeNull();
  });
});
