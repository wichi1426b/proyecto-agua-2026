import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth';

export const rolGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Roles permitidos definidos en la ruta
  const rolesPermitidos = route.data?.['roles'] as string[];

  if (!rolesPermitidos || rolesPermitidos.length === 0) {
    return true;
  }

  if (authService.tieneAcceso(rolesPermitidos)) {
    return true;
  }

  // No tiene el rol necesario, redirige al dashboard
  router.navigate(['/dashboard']);
  return false;
};