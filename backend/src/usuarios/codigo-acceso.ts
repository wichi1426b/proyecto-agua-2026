import { randomInt } from 'crypto';

// Sin 0/O ni 1/I/L para que se pueda dictar o copiar sin confundirse
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Codigo personal de acceso, ej. AQ-7K3M-9PXD */
export function generarCodigoAcceso(): string {
  const bloque = () =>
    Array.from({ length: 4 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
  return `AQ-${bloque()}-${bloque()}`;
}

export function normalizarCodigo(codigo: string | undefined | null): string {
  return (codigo || '').trim().toUpperCase();
}
