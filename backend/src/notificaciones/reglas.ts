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
