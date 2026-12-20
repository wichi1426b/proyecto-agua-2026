import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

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

  tanques: Tanque[] = [];
  formulario: Partial<Tanque> = {};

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
        this.error = 'Error al cargar tanques';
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
    if (tanque) {
      this.modoEdicion = true;
      this.formulario = { ...tanque };
    } else {
      this.modoEdicion = false;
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
    if (!this.formulario.nombre || !this.formulario.zona || !this.formulario.direccion) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    this.cargando = true;
    this.error = '';

    if (this.modoEdicion && this.formulario.id) {
      this.apiService.actualizarTanque(this.formulario.id, this.formulario).subscribe({
        next: () => {
          this.cargarTanques();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
        },
        error: (err) => {
          this.error = 'Error al actualizar tanque';
          this.cargando = false;
        }
      });
    } else {
      this.apiService.crearTanque(this.formulario).subscribe({
        next: () => {
          this.cargarTanques();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
        },
        error: (err) => {
          this.error = 'Error al crear tanque';
          this.cargando = false;
        }
      });
    }
  }

  confirmarEliminar(tanque: Tanque): void {
    this.tanqueAEliminar = tanque;
    this.mostrarModalEliminar = true;
  }

  eliminarTanque(): void {
    if (!this.tanqueAEliminar) return;

    this.apiService.eliminarTanque(this.tanqueAEliminar.id).subscribe({
      next: () => {
        this.cargarTanques();
        this.mostrarModalEliminar = false;
        this.tanqueAEliminar = null;
      },
      error: (err) => {
        this.error = 'Error al eliminar tanque';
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