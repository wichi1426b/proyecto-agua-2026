import { Routes } from '@angular/router';
import { Login } from './auth/login/login';
import { Registro } from './auth/registro/registro';
import { Dashboard } from './pages/dashboard/dashboard';
import { Alertas } from './pages/alertas/alertas';
import { Red } from './pages/red/red';
import { Tanques } from './pages/tanques/tanques';
import { Calidad } from './pages/calidad/calidad';
import { Iot } from './pages/iot/iot';
import { Domicilios } from './pages/domicilios/domicilios';
import { Zonas } from './pages/zonas/zonas';
import { Usuarios } from './pages/usuarios/usuarios';
import { Reportes } from './pages/reportes/reportes';
import { Configuracion } from './pages/configuracion/configuracion';
import { MiAgua } from './pages/mi-agua/mi-agua';
import { Prototipos } from './pages/prototipos/prototipos';
import { MisNotificaciones } from './pages/mis-notificaciones/mis-notificaciones';
import { authGuard } from './auth/guards/auth-guard';
import { rolGuard } from './auth/guards/rol-guard';

export const routes: Routes = [
  // Rutas públicas
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: Login },
  { path: 'registro', component: Registro },

  // Rutas protegidas — requieren login
  {
    path: 'dashboard',
    component: Dashboard,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },

  // Vista del cliente
  {
    path: 'mi-agua',
    component: MiAgua,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['usuario'], vista: 'estado' }
  },
  {
    path: 'mis-tanques',
    component: MiAgua,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['usuario'], vista: 'tanques' }
  },
  {
    path: 'mis-notificaciones',
    component: MisNotificaciones,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['usuario'] }
  },
  {
    path: 'mi-domicilio',
    component: MiAgua,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['usuario'], vista: 'domicilio' }
  },

  {
    path: 'prototipos',
    component: Prototipos,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },

  // Alertas — admin y operador
  {
    path: 'alertas',
    component: Alertas,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'alertas/:sub',
    component: Alertas,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },

  // Monitoreo — admin y operador
  {
    path: 'red',
    component: Red,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'red/:sub',
    component: Red,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'tanques',
    component: Tanques,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'tanques/:sub',
    component: Tanques,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'calidad',
    component: Calidad,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'calidad/:sub',
    component: Calidad,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'iot',
    component: Iot,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'iot/:sub',
    component: Iot,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },

  // Gestión — solo admin
  {
    path: 'domicilios',
    component: Domicilios,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'domicilios/:sub',
    component: Domicilios,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'zonas',
    component: Zonas,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'zonas/:sub',
    component: Zonas,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'usuarios',
    component: Usuarios,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'usuarios/:sub',
    component: Usuarios,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },

  // Analítica — admin y operador
  { path: 'prediccion', redirectTo: 'dashboard' },
  { path: 'prediccion/:sub', redirectTo: 'dashboard' },
  {
    path: 'reportes',
    component: Reportes,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },
  {
    path: 'reportes/:sub',
    component: Reportes,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador', 'operador'] }
  },

  // Normativa — admin y operador
  { path: 'normativa', redirectTo: 'dashboard' },
  { path: 'normativa/:sub', redirectTo: 'dashboard' },

  // Configuración — solo admin
  {
    path: 'config',
    component: Configuracion,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },
  {
    path: 'config/:sub',
    component: Configuracion,
    canActivate: [authGuard, rolGuard],
    data: { roles: ['administrador'] }
  },

  // Ruta no encontrada
  { path: '**', redirectTo: 'login' }
];