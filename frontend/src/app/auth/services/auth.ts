import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

export interface Usuario {
  email: string;
  rol: 'administrador' | 'operador' | 'usuario';
  nombre: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  // TODO: reemplazar con llamadas reales al backend NestJS
  // El backend validará JWT y retornará los datos del usuario

  private usuariosSimulados: Usuario[] = [
    { email: 'admin@aquamonitor.bo', rol: 'administrador', nombre: 'Administrador' },
    { email: 'operador@aquamonitor.bo', rol: 'operador', nombre: 'Operador' },
    { email: 'usuario@aquamonitor.bo', rol: 'usuario', nombre: 'Usuario Final' },
  ];

  constructor(private router: Router) {}

  // TODO: reemplazar con POST /auth/login al backend NestJS
  login(email: string, password: string): boolean {
    const usuario = this.usuariosSimulados.find(u => u.email === email);
    if (usuario && password === '123456') {
      localStorage.setItem('token', 'jwt-simulado-' + usuario.rol);
      localStorage.setItem('rol', usuario.rol);
      localStorage.setItem('email', usuario.email);
      localStorage.setItem('nombre', usuario.nombre);
      return true;
    }
    return false;
  }

  logout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('rol');
    localStorage.removeItem('email');
    localStorage.removeItem('nombre');
    this.router.navigate(['/login']);
  }

  estaLogueado(): boolean {
    // TODO: validar JWT real con el backend NestJS
    return !!localStorage.getItem('token');
  }

  getRol(): string {
    return localStorage.getItem('rol') || '';
  }

  getNombre(): string {
    return localStorage.getItem('nombre') || '';
  }

  getEmail(): string {
    return localStorage.getItem('email') || '';
  }

  esAdmin(): boolean {
    return this.getRol() === 'administrador';
  }

  esOperador(): boolean {
    return this.getRol() === 'operador';
  }

  esUsuario(): boolean {
    return this.getRol() === 'usuario';
  }

  tieneAcceso(rolesPermitidos: string[]): boolean {
    return rolesPermitidos.includes(this.getRol());
  }
}