import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';

interface Tanque {
  id: number;
  nombre: string;
  zona: string;
  tipo: 'principal' | 'domiciliario';
  capacidad: number;
  nivelActual: number;
  estado: 'optimo' | 'minimo' | 'critico';
  ph: number;
  ultimaLectura: string;
  direccion: string;
  activo: boolean;
}

@Component({
  selector: 'app-tanques',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tanques.html',
  styleUrls: ['./tanques.css']
})
export class Tanques implements OnInit {

  vistaActual: 'lista' | 'formulario' = 'lista';
  filtroTipo: 'todos' | 'principal' | 'domiciliario' = 'todos';
  filtroEstado: 'todos' | 'optimo' | 'minimo' | 'critico' = 'todos';
  busqueda = '';
  modoEdicion = false;
  tanqueSeleccionado: Tanque | null = null;
  mostrarModalEliminar = false;
  tanqueAEliminar: Tanque | null = null;
  cargando = false;
  error = '';
  exito = '';

  tanques: Tanque[] = [];
  formulario: Partial<Tanque> = {};
  zonas: any[] = [];
  domicilios: any[] = [];
  // Domicilio que recibe agua de este tanque (solo tanques domiciliarios)
  domicilioId: number | null = null;

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, 'todos' | 'principal' | 'domiciliario'> = {
        principal: 'principal', domiciliarios: 'domiciliario', niveles: 'todos', historial: 'todos',
      };
      if (mapa[sub]) this.filtroTipo = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarTanques();
    this.apiService.getZonas().subscribe({ next: (z) => (this.zonas = z), error: () => {} });
    this.cargarDomicilios();
  }

  cargarDomicilios(): void {
    this.apiService.getDomicilios().subscribe({
      next: (d) => (this.domicilios = d),
      error: () => {}
    });
  }

  // Domicilio vinculado a un tanque (el vinculo es por nombre del tanque)
  domicilioDe(t: { nombre: string }): any | null {
    return this.domicilios.find(d => d.tanqueAsignado === t.nombre) || null;
  }

  // Domicilios que se pueden elegir: los libres, o el que ya tiene este tanque
  get domiciliosElegibles(): any[] {
    const actual = this.formulario.nombre;
    const zona = this.formulario.zona;
    return this.domicilios.filter(d =>
      (!d.tanqueAsignado || d.tanqueAsignado === (this.tanqueSeleccionado?.nombre ?? actual)) &&
      (!zona || d.zona === zona)
    );
  }

  cargarTanques(): void {
    this.cargando = true;
    this.apiService.getTanques().subscribe({
      next: (tanques) => {
        this.tanques = tanques.map(t => ({
          ...t,
          ultimaLectura: t.ultimaLectura
            ? new Date(t.ultimaLectura).toLocaleString('es')
            : 'Sin lectura'
        }));
        this.cargando = false;
      },
      error: (err) => {
        this.error = mensajeError(err, 'Error al cargar tanques');
        this.cargando = false;
      }
    });
  }

  get tanquesFiltrados(): Tanque[] {
    return this.tanques.filter(t => {
      const coincideTipo = this.filtroTipo === 'todos' || t.tipo === this.filtroTipo;
      const coincideEstado = this.filtroEstado === 'todos' || t.estado === this.filtroEstado;
      const coincideBusqueda = !this.busqueda ||
        t.nombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        t.zona.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        t.direccion.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideTipo && coincideEstado && coincideBusqueda;
    });
  }

  get totalPrincipal(): number {
    return this.tanques.filter(t => t.tipo === 'principal').length;
  }

  get totalDomiciliario(): number {
    return this.tanques.filter(t => t.tipo === 'domiciliario').length;
  }

  get totalCriticos(): number {
    return this.tanques.filter(t => t.estado === 'critico').length;
  }

  get nivelPromedio(): number {
    if (!this.tanques.length) return 0;
    return Math.round(
      this.tanques.reduce((acc, t) => acc + t.nivelActual, 0) / this.tanques.length
    );
  }

  abrirFormulario(tanque?: Tanque): void {
    this.error = '';
    this.tanqueSeleccionado = tanque || null;
    if (tanque) {
      this.modoEdicion = true;
      this.formulario = { ...tanque };
      this.domicilioId = this.domicilioDe(tanque)?.id ?? null;
    } else {
      this.modoEdicion = false;
      this.domicilioId = null;
      this.formulario = {
        tipo: 'principal',
        estado: 'optimo',
        nivelActual: 0,
        capacidad: 50000,
        ph: 7.0,
        activo: true,
      };
    }
    this.vistaActual = 'formulario';
  }

  guardarTanque(): void {
    const f = this.formulario;
    if (!f.nombre?.trim() || !f.zona || !f.direccion?.trim()) {
      this.error = 'Completa todos los campos obligatorios (nombre, zona y direccion)';
      return;
    }
    if (f.capacidad === undefined || f.capacidad === null || Number(f.capacidad) <= 0) {
      this.error = 'La capacidad debe ser mayor que 0';
      return;
    }
    const nivel = Number(f.nivelActual ?? 0);
    if (isNaN(nivel) || nivel < 0 || nivel > 100) {
      this.error = 'El nivel debe estar entre 0 y 100';
      return;
    }

    this.cargando = true;
    this.error = '';

    // Solo se envian los campos que el servidor acepta (no el registro completo)
    const datos: any = {
      nombre: f.nombre.trim(),
      tipo: f.tipo,
      zona: f.zona,
      direccion: f.direccion.trim(),
      capacidad: Number(f.capacidad),
      nivelActual: nivel,
      ph: f.ph === undefined || f.ph === null ? undefined : Number(f.ph),
      estado: f.estado,
      activo: f.activo,
      domicilioId: f.tipo === 'domiciliario' ? this.domicilioId : null,
    };

    const peticion = this.modoEdicion && f.id
      ? this.apiService.actualizarTanque(f.id, datos)
      : this.apiService.crearTanque(datos);

    peticion.subscribe({
      next: () => {
        this.cargarTanques();
        this.cargarDomicilios();
        this.vistaActual = 'lista';
        this.formulario = {};
        this.tanqueSeleccionado = null;
        this.cargando = false;
      },
      error: (err) => {
        this.error = mensajeError(err, this.modoEdicion
          ? 'No se pudo actualizar el tanque.' : 'No se pudo crear el tanque.');
        this.cargando = false;
      }
    });
  }

  confirmarEliminar(tanque: Tanque): void {
    this.tanqueAEliminar = tanque;
    this.mostrarModalEliminar = true;
  }

  eliminarTanque(): void {
    if (!this.tanqueAEliminar) return;

    this.apiService.eliminarTanque(this.tanqueAEliminar.id).subscribe({
      next: (r: any) => {
        this.cargarTanques();
        this.cargarDomicilios();
        this.mostrarModalEliminar = false;
        this.tanqueAEliminar = null;
        this.exito = r?.mensaje || 'Tanque eliminado.';
        setTimeout(() => (this.exito = ''), 8000);
      },
      error: (err) => {
        this.error = mensajeError(err, 'No se pudo eliminar el tanque.');
        this.mostrarModalEliminar = false;
      }
    });
  }

  cancelar(): void {
    this.vistaActual = 'lista';
    this.formulario = {};
    this.mostrarModalEliminar = false;
    this.tanqueAEliminar = null;
    this.error = '';
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      optimo: '#27ae60',
      minimo: '#f39c12',
      critico: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      optimo: 'Optimo',
      minimo: 'Minimo',
      critico: 'Critico',
    };
    return labels[estado] || estado;
  }

  calcularEstado(nivel: number): 'optimo' | 'minimo' | 'critico' {
    if (nivel >= 50) return 'optimo';
    if (nivel >= 25) return 'minimo';
    return 'critico';
  }

  onNivelChange(): void {
    if (this.formulario.nivelActual !== undefined) {
      this.formulario.estado = this.calcularEstado(this.formulario.nivelActual);
    }
  }
}