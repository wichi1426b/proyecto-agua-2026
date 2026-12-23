// Convierte el error de una llamada HTTP en un texto que se pueda mostrar.
// Evita que un fallo del servidor parezca "no hace nada".
export function mensajeError(err: any, porDefecto: string): string {
  if (err?.status === 0) return 'No se pudo conectar con el servidor.';
  if (err?.status === 403) return 'No tienes permiso para realizar esta accion.';
  const m = err?.error?.message;
  return Array.isArray(m) ? m.join('. ') : (m || porDefecto);
}
