import { Veredicto } from '../cliente/evaluar-agua';

export type TipoAviso = 'no_consumible' | 'precaucion' | 'recuperada';

/**
 * Solo se avisa cuando el estado CAMBIA, para no repetir el mismo correo
 * en cada medicion. Devuelve null si no hay nada que avisar.
 */
export function decidirAviso(antes: Veredicto | null, ahora: Veredicto): TipoAviso | null {
  if (ahora === antes || ahora === 'sin_datos') return null;
  if (ahora === 'no_consumible' || ahora === 'precaucion') return ahora;
  // ahora es consumible: solo vale la pena avisar si antes habia un problema
  return antes === 'no_consumible' || antes === 'precaucion' ? 'recuperada' : null;
}

export type TipoAvisoNivel = 'nivel_critico' | 'nivel_minimo' | 'nivel_recuperado';
export type EstadoNivel = 'optimo' | 'minimo' | 'critico';

/**
 * Avisa cuando el nivel del tanque entra en minimo o critico, o vuelve a optimo
 * despues de haber estado bajo. Sin cambio de estado no hay aviso.
 * `antes` null = tanque nuevo o recien asignado a un domicilio.
 */
export function decidirAvisoNivel(antes: EstadoNivel | null, ahora: EstadoNivel): TipoAvisoNivel | null {
  if (ahora === antes) return null;
  if (ahora === 'critico') return 'nivel_critico';
  if (ahora === 'minimo') return 'nivel_minimo';
  return antes === 'minimo' || antes === 'critico' ? 'nivel_recuperado' : null;
}
