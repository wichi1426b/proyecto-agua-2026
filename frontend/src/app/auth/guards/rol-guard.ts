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

  // No tiene el rol necesario: va a la pantalla de inicio de su rol
  const rol = localStorage.getItem('rol');
  const inicio = rol === 'usuario' ? '/mi-agua'
    : rol === 'administrador' || rol === 'operador' ? '/dashboard' : '/login';
  router.navigate([inicio]);
  return false;
};