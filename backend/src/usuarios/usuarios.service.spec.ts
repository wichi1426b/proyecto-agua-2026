import { BadRequestException, ConflictException } from '@nestjs/common';
import { UsuariosService } from './usuarios.service';
import { RolUsuario } from './entities/usuario.entity';

const admin = (id: number, activo = true) => ({ id, rol: RolUsuario.ADMINISTRADOR, activo, email: `a${id}@x.com`, ci: `${id}` });

function crear(opts: { usuario: any; otrosAdmins?: number; duplicado?: any }) {
  const usuarioRepo: any = {
    findOne: jest.fn(async ({ where }: any) => (where.id && !where.email && !where.ci ? opts.usuario : (where.email || where.ci) ? opts.duplicado ?? null : null)),
    count: jest.fn(async () => opts.otrosAdmins ?? 0),
    save: jest.fn(async (u: any) => u),
    remove: jest.fn(async (u: any) => u),
  };
  const domicilioRepo: any = {
    find: jest.fn(async () => [{ id: 3, direccion: 'Calle 1', tanqueAsignado: 'Tanque Casa' }]),
    remove: jest.fn(async (d: any) => d),
  };
  const notificacionRepo: any = { delete: jest.fn(async () => ({})) };
  const preferenciaRepo: any = { delete: jest.fn(async () => ({})) };
  const servicio = new UsuariosService(usuarioRepo, domicilioRepo, notificacionRepo, preferenciaRepo);
  return { servicio, usuarioRepo, domicilioRepo, notificacionRepo, preferenciaRepo };
}

describe('UsuariosService', () => {
  it('rechaza un correo que ya usa otra cuenta', async () => {
    const { servicio } = crear({ usuario: { id: 5, rol: RolUsuario.USUARIO, activo: true }, duplicado: { id: 9 } });
    await expect(servicio.update(5, { email: 'otro@x.com' }, 1)).rejects.toBeInstanceOf(ConflictException);
  });

  it('permite cambiar el correo si nadie lo usa', async () => {
    const { servicio } = crear({ usuario: { id: 5, rol: RolUsuario.USUARIO, activo: true } });
    const r = await servicio.update(5, { email: 'nuevo@x.com' }, 1);
    expect(r.email).toBe('nuevo@x.com');
  });

  it('no deja eliminar la propia cuenta', async () => {
    const { servicio } = crear({ usuario: admin(1), otrosAdmins: 3 });
    await expect(servicio.remove(1, 1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('no deja eliminar al unico administrador activo', async () => {
    const { servicio } = crear({ usuario: admin(2), otrosAdmins: 0 });
    await expect(servicio.remove(2, 1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('no deja desactivar ni degradar al unico administrador', async () => {
    const { servicio } = crear({ usuario: admin(2), otrosAdmins: 0 });
    await expect(servicio.toggleEstado(2, 1)).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.update(2, { rol: RolUsuario.OPERADOR }, 1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('no deja quitarse el rol de administrador a uno mismo', async () => {
    const { servicio } = crear({ usuario: admin(1), otrosAdmins: 3 });
    await expect(servicio.update(1, { rol: RolUsuario.OPERADOR }, 1)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('elimina a un administrador cuando hay otros', async () => {
    const { servicio, usuarioRepo } = crear({ usuario: admin(2), otrosAdmins: 1 });
    await servicio.remove(2, 1);
    expect(usuarioRepo.remove).toHaveBeenCalled();
  });

  it('al eliminar un cliente borra su domicilio, libera el tanque y avisa', async () => {
    const { servicio, domicilioRepo, notificacionRepo, preferenciaRepo, usuarioRepo } =
      crear({ usuario: { id: 7, rol: RolUsuario.USUARIO, activo: true } });
    const r = await servicio.remove(7, 1);
    expect(domicilioRepo.remove).toHaveBeenCalledWith([expect.objectContaining({ id: 3 })]);
    expect(r.mensaje).toContain('Calle 1');
    expect(r.mensaje).toContain('Tanque Casa');
    expect(notificacionRepo.delete).toHaveBeenCalledWith({ usuarioId: 7 });
    expect(preferenciaRepo.delete).toHaveBeenCalledWith({ usuarioId: 7 });
    expect(usuarioRepo.remove).toHaveBeenCalled();
  });
});
