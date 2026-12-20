/**
 * Origenes permitidos para CORS (API REST y WebSocket).
 * Se lee de CORS_ORIGIN (lista separada por comas). Por defecto: el frontend local.
 * Se evalua en cada peticion, cuando .env ya fue cargado por ConfigModule.
 */
export function origenesPermitidos(): string[] {
  return (process.env.CORS_ORIGIN || 'http://localhost:4200')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function validarOrigen(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  // Sin Origin (curl, Postman, servidor a servidor): se permite
  if (!origin || origenesPermitidos().includes(origin)) {
    callback(null, true);
  } else {
    // Sin cabeceras CORS: el navegador bloquea la peticion (sin error 500)
    callback(null, false);
  }
}
