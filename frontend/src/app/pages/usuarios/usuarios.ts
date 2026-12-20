import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface Usuario {
  id: number;
  nombre: string;
  apellido: string;
  ci: string;
  telefono: string;
  email: string;
  rol: 'administrador' | 'operador' | 'usuario';
  estado: 'activo' | 'inactivo';
  fechaRegistro: string;
  ultimoAcceso: string;
  zona?: string;
}

@Component({
  selector: 'app-usuarios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './usuarios.html',
  styleUrls: ['./usuarios.css']
})
export class Usuarios implements OnInit {

  vistaActual: 'lista' | 'formulario' = 'lista';
  filtroRol: 'todos' | 'administrador' | 'operador' | 'usuario' = 'todos';
  filtroEstado: 'todos' | 'activo' | 'inactivo' = 'todos';
  busqueda = '';
  modoEdicion = false;
  mostrarModalEliminar = false;
  usuarioAEliminar: Usuario | null = null;
  mostrarPassword = false;
  passwordNuevo = '';
  cargando = false;
  error = '';

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];
  usuarios: Usuario[] = [];
  formulario: Partial<Usuario> = {};

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, 'todos' | 'administrador' | 'operador' | 'usuario'> = {
        lista: 'todos', admins: 'administrador', operadores: 'operador', finales: 'usuario', roles: 'todos',
      };
      if (mapa[sub]) this.filtroRol = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  cargarUsuarios(): void {
    this.cargando = true;
    this.apiService.getUsuarios().subscribe({
      next: (usuarios) => {
        this.usuarios = usuarios.map(u => ({
          ...u,
          estado: u.activo ? 'activo' : 'inactivo',
          fechaRegistro: new Date(u.fechaRegistro).toLocaleDateString('es'),
          ultimoAcceso: u.ultimoAcceso
            ? new Date(u.ultimoAcceso).toLocaleString('es')
            : 'Nunca',
        }));
        this.cargando = false;
      },
      error: () => { this.cargando = false; }
    });
  }

  get usuariosFiltrados(): Usuario[] {
    return this.usuarios.filter(u => {
      const coincideRol = this.filtroRol === 'todos' || u.rol === this.filtroRol;
      const coincideEstado = this.filtroEstado === 'todos' || u.estado === this.filtroEstado;
      const coincideBusqueda = !this.busqueda ||
        `${u.nombre} ${u.apellido}`.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        u.email.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        u.ci.includes(this.busqueda);
      return coincideRol && coincideEstado && coincideBusqueda;
    });
  }

  get totalAdmins(): number {
    return this.usuarios.filter(u => u.rol === 'administrador').length;
  }

  get totalOperadores(): number {
    return this.usuarios.filter(u => u.rol === 'operador').length;
  }

  get totalUsuarios(): number {
    return this.usuarios.filter(u => u.rol === 'usuario').length;
  }

  get totalActivos(): number {
    return this.usuarios.filter(u => u.estado === 'activo').length;
  }

  abrirFormulario(usuario?: Usuario): void {
    if (usuario) {
      this.modoEdicion = true;
      this.formulario = { ...usuario };
    } else {
      this.modoEdicion = false;
      this.formulario = {
        rol: 'usuario',
        estado: 'activo',
      };
    }
    this.passwordNuevo = '';
    this.vistaActual = 'formulario';
  }

  guardarUsuario(): void {
    if (!this.formulario.nombre || !this.formulario.apellido ||
        !this.formulario.email || !this.formulario.ci) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    this.cargando = true;
    this.error = '';

    const datos: any = {
      nombre: this.formulario.nombre,
      apellido: this.formulario.apellido,
      ci: this.formulario.ci,
      telefono: this.formulario.telefono,
      email: this.formulario.email,
      rol: this.formulario.rol,
      zona: this.formulario.zona,
      activo: this.formulario.estado === 'activo',
    };

    if (this.passwordNuevo) {
      datos.password = this.passwordNuevo;
    }

    if (this.modoEdicion && this.formulario.id) {
      this.apiService.actualizarUsuario(this.formulario.id, datos).subscribe({
        next: () => {
          this.cargarUsuarios();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.passwordNuevo = '';
          this.cargando = false;
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al actualizar usuario';
          this.cargando = false;
        }
      });
    } else {
      if (!this.passwordNuevo) {
        this.error = 'La contrasena es obligatoria para nuevos usuarios';
        this.cargando = false;
        return;
      }
      datos.password = this.passwordNuevo;
      this.apiService.crearUsuario(datos).subscribe({
        next: () => {
          this.cargarUsuarios();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.passwordNuevo = '';
          this.cargando = false;
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al crear usuario';
          this.cargando = false;
        }
      });
    }
  }

  toggleEstado(usuario: Usuario): void {
    this.apiService.toggleEstadoUsuario(usuario.id).subscribe({
      next: () => {
        usuario.estado = usuario.estado === 'activo' ? 'inactivo' : 'activo';
      },
      error: () => {}
    });
  }

  confirmarEliminar(usuario: Usuario): void {
    this.usuarioAEliminar = usuario;
    this.mostrarModalEliminar = true;
  }

  eliminarUsuario(): void {
    if (!this.usuarioAEliminar) return;
    this.apiService.eliminarUsuario(this.usuarioAEliminar.id).subscribe({
      next: () => {
        this.cargarUsuarios();
        this.mostrarModalEliminar = false;
        this.usuarioAEliminar = null;
      },
      error: () => {
        this.mostrarModalEliminar = false;
      }
    });
  }

  cancelar(): void {
    this.vistaActual = 'lista';
    this.formulario = {};
    this.passwordNuevo = '';
    this.mostrarModalEliminar = false;
    this.usuarioAEliminar = null;
    this.error = '';
  }

  getRolColor(rol: string): string {
    const colores: Record<string, string> = {
      administrador: '#1e90d6',
      operador: '#f39c12',
      usuario: '#27ae60',
    };
    return colores[rol] || '#94b5cc';
  }

  getRolLabel(rol: string): string {
    const labels: Record<string, string> = {
      administrador: 'Administrador',
      operador: 'Operador',
      usuario: 'Usuario Final',
    };
    return labels[rol] || rol;
  }

  getRolIcono(rol: string): string {
    const iconos: Record<string, string> = {
      administrador: 'AD',
      operador: 'OP',
      usuario: 'US',
    };
    return iconos[rol] || 'US';
  }
}