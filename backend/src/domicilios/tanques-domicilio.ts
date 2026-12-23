/**
 * Un domicilio puede tener varios tanques (un hotel, un edificio...).
 * En la columna `tanqueAsignado` se guardan los nombres separados por " | ".
 * Estas funciones son el unico lugar que conoce ese formato.
 */
export const SEPARADOR_TANQUES = ' | ';

export function listaTanques(valor?: string | null): string[] {
  if (!valor) return [];
  return valor.split('|').map((n) => n.trim()).filter(Boolean);
}

export function unirTanques(nombres: string[]): string | null {
  const limpios = [...new Set(nombres.map((n) => n.trim()).filter(Boolean))];
  return limpios.length ? limpios.join(SEPARADOR_TANQUES) : null;
}

export function tieneTanque(valor: string | null | undefined, nombre: string): boolean {
  return listaTanques(valor).includes(nombre);
}

export function agregarTanque(valor: string | null | undefined, nombre: string): string | null {
  return unirTanques([...listaTanques(valor), nombre]);
}

export function quitarTanque(valor: string | null | undefined, nombre: string): string | null {
  return unirTanques(listaTanques(valor).filter((n) => n !== nombre));
}

export function renombrarTanque(valor: string | null | undefined, anterior: string, nuevo: string): string | null {
  return unirTanques(listaTanques(valor).map((n) => (n === anterior ? nuevo : n)));
}
