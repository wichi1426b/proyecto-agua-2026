import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  validarNombrePropio, validarCI, validarTelefono, validarEmail, validarPassword
} from '../../shared/validaciones';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface Usuario {
  id: number;
  codigoAcceso?: string | null;
  nombre: string;
  apellido: string;
  ci: string;
  telefono: string;
  email: string;
  rol: 'administrador' | 'operador' | 'usuario';
  estado: 'activo' | 'inactivo' | 'pendiente';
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
  filtroEstado: 'todos' | 'activo' | 'inactivo' | 'pendiente' = 'todos';
  busqueda = '';
  modoEdicion = false;
  mostrarModalEliminar = false;
  usuarioAEliminar: Usuario | null = null;
  mostrarPassword = false;
  passwordNuevo = '';
  cargando = false;
  error = '';
  errorLista = '';
  exitoLista = '';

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
          estado: u.pendienteAprobacion ? 'pendiente' : (u.activo ? 'activo' : 'inactivo'),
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

  /** El servidor puede devolver el mensaje como texto o como lista */
  private mensajeError(err: any, porDefecto: string): string {
    if (err?.status === 0) return 'No se pudo conectar con el servidor.';
    const m = err?.error?.message;
    return Array.isArray(m) ? m.join('. ') : (m || porDefecto);
  }

  copiarCodigo(codigo?: string | null): void {
    if (!codigo) return;
    navigator.clipboard?.writeText(codigo);
    this.copiado = codigo;
    setTimeout(() => (this.copiado = ''), 2000);
  }

  copiado = '';

  guardarUsuario(): void {
    if (!this.formulario.nombre || !this.formulario.apellido ||
        !this.formulario.email || !this.formulario.ci) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    const f = this.formulario;
    const invalido =
      validarNombrePropio(f.nombre || '', 'El nombre') ||
      validarNombrePropio(f.apellido || '', 'El apellido') ||
      validarCI(f.ci || '') ||
      validarTelefono(f.telefono || '') ||
      validarEmail(f.email || '') ||
      (!this.modoEdicion || this.passwordNuevo ? validarPassword(this.passwordNuevo) : '');
    if (invalido) {
      this.error = invalido;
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
          this.error = this.mensajeError(err, 'No se pudo actualizar el usuario.');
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
          this.error = this.mensajeError(err, 'No se pudo crear el usuario.');
          this.cargando = false;
        }
      });
    }
  }

  get totalPendientes(): number {
    return this.usuarios.filter(u => u.estado === 'pendiente').length;
  }

  aprobar(usuario: Usuario): void {
    this.errorLista = '';
    this.apiService.aprobarUsuario(usuario.id).subscribe({
      next: () => { usuario.estado = 'activo'; },
      error: (err) => { this.errorLista = this.mensajeError(err, 'No se pudo aprobar la cuenta.'); }
    });
  }

  toggleEstado(usuario: Usuario): void {
    this.errorLista = '';
    this.apiService.toggleEstadoUsuario(usuario.id).subscribe({
      next: () => {
        usuario.estado = usuario.estado === 'activo' ? 'inactivo' : 'activo';
      },
      error: (err) => { this.errorLista = this.mensajeError(err, 'No se pudo cambiar el estado.'); }
    });
  }

  confirmarEliminar(usuario: Usuario): void {
    this.usuarioAEliminar = usuario;
    this.mostrarModalEliminar = true;
  }

  eliminarUsuario(): void {
    if (!this.usuarioAEliminar) return;
    this.errorLista = '';
    this.apiService.eliminarUsuario(this.usuarioAEliminar.id).subscribe({
      next: (r: any) => {
        this.cargarUsuarios();
        this.mostrarModalEliminar = false;
        this.usuarioAEliminar = null;
        this.exitoLista = r?.mensaje || 'Usuario eliminado.';
        setTimeout(() => (this.exitoLista = ''), 8000);
      },
      error: (err) => {
        this.errorLista = this.mensajeError(err, 'No se pudo eliminar el usuario.');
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
    this.errorLista = '';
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