import { DestroyRef, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/**
 * Cada pagina se registra con rutas del tipo /modulo/:sub (p. ej. /iot/mqtt).
 * Este helper avisa a la pagina cada vez que cambia :sub, tambien cuando Angular
 * reutiliza el mismo componente al pasar de /iot/estado a /iot/mqtt.
 * Debe llamarse dentro del constructor (contexto de inyeccion).
 */
export function escucharSubRuta(aplicar: (sub: string) => void): void {
  const route = inject(ActivatedRoute);
  const destroyRef = inject(DestroyRef);
  route.paramMap
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe((params) => aplicar(params.get('sub') || ''));
}
