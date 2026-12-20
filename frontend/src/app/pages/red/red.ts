import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

@Component({
  selector: 'app-red',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './red.html',
  styleUrls: ['./red.css']
})
export class Red implements OnInit {

  tabActual: 'resumen' | 'sectores' | 'fugas' | 'nuevo-sector' | 'nueva-fuga' = 'resumen';
  filtroZona = 'todos';
  filtroEstado = 'todos';
  busqueda = '';
  cargando = false;
  guardando = false;
  error = '';
  mensajeExito = '';

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];

  resumen: any = {
    totalSectores: 0,
    sectoresActivos: 0,
    sectoresCriticos: 0,
    totalFugas: 0,
    fugasActivas: 0,
    fugasGraves: 0,
    presionPromedio: 0,
    caudalTotal: 0,
    longitudTotal: 0,
    perdidaTotal: 0,
  };

  sectores: any[] = [];
  fugas: any[] = [];

  formularioSector: any = {
    nombre: '',
    zona: 'Zona Norte',
    estado: 'activo',
    presion: 0,
    caudal: 0,
    domiciliosConectados: 0,
    longitudRed: 0,
  };

  formularioFuga: any = {
    sector: '',
    zona: 'Zona Norte',
    ubicacion: '',
    severidad: 'leve',
    perdidaEstimada: 0,
    descripcion: '',
    reportadoPor: '',
  };

  modoEdicionSector = false;
  sectorEditandoId: number | null = null;

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'estado': 'resumen',
        'mapa': 'sectores',
        'zonas': 'sectores',
        'fugas': 'fugas',
        'presion': 'sectores',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;

    this.apiService.getResumenRed().subscribe({
      next: (res) => { this.resumen = res; },
      error: () => {}
    });

    this.apiService.getSectores().subscribe({
      next: (data) => {
        this.sectores = data;
        this.cargando = false;
      },
      error: () => { this.cargando = false; }
    });

    this.apiService.getFugas().subscribe({
      next: (data) => {
        this.fugas = data.map(f => ({
          ...f,
          fechaDeteccion: new Date(f.fechaDeteccion).toLocaleString('es'),
        }));
      },
      error: () => {}
    });
  }

  get sectoresFiltrados(): any[] {
    return this.sectores.filter(s => {
      const coincideZona = this.filtroZona === 'todos' || s.zona === this.filtroZona;
      const coincideEstado = this.filtroEstado === 'todos' || s.estado === this.filtroEstado;
      const coincideBusqueda = !this.busqueda ||
        s.nombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        s.zona.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideZona && coincideEstado && coincideBusqueda;
    });
  }

  get fugasFiltradas(): any[] {
    return this.fugas.filter(f => {
      const coincideZona = this.filtroZona === 'todos' || f.zona === this.filtroZona;
      const coincideEstado = this.filtroEstado === 'todos' || f.estado === this.filtroEstado;
      return coincideZona && coincideEstado;
    });
  }

  get fugasActivas(): any[] {
    return this.fugas.filter(f => f.estado === 'detectada');
  }

  abrirNuevoSector(sector?: any): void {
    if (sector) {
      this.modoEdicionSector = true;
      this.sectorEditandoId = sector.id;
      this.formularioSector = { ...sector };
    } else {
      this.modoEdicionSector = false;
      this.sectorEditandoId = null;
      this.formularioSector = {
        nombre: '',
        zona: 'Zona Norte',
        estado: 'activo',
        presion: 0,
        caudal: 0,
        domiciliosConectados: 0,
        longitudRed: 0,
      };
    }
    this.tabActual = 'nuevo-sector';
  }

  guardarSector(): void {
    if (!this.formularioSector.nombre || !this.formularioSector.zona) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    this.guardando = true;
    this.error = '';

    if (this.modoEdicionSector && this.sectorEditandoId) {
      this.apiService.actualizarSector(
        this.sectorEditandoId, this.formularioSector
      ).subscribe({
        next: () => {
          this.mensajeExito = 'Sector actualizado correctamente';
          this.guardando = false;
          this.cargarDatos();
          this.tabActual = 'sectores';
          setTimeout(() => this.mensajeExito = '', 3000);
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al actualizar sector';
          this.guardando = false;
        }
      });
    } else {
      this.apiService.crearSector(this.formularioSector).subscribe({
        next: () => {
          this.mensajeExito = 'Sector creado correctamente';
          this.guardando = false;
          this.cargarDatos();
          this.tabActual = 'sectores';
          setTimeout(() => this.mensajeExito = '', 3000);
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al crear sector';
          this.guardando = false;
        }
      });
    }
  }

  eliminarSector(sector: any): void {
    if (!confirm(`Eliminar ${sector.nombre}?`)) return;
    this.apiService.eliminarSector(sector.id).subscribe({
      next: () => { this.cargarDatos(); },
      error: () => {}
    });
  }

  guardarFuga(): void {
    if (!this.formularioFuga.sector || !this.formularioFuga.ubicacion) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    this.guardando = true;
    this.error = '';

    this.apiService.crearFuga(this.formularioFuga).subscribe({
      next: () => {
        this.mensajeExito = 'Fuga registrada correctamente';
        this.guardando = false;
        this.cargarDatos();
        this.tabActual = 'fugas';
        setTimeout(() => this.mensajeExito = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Error al registrar fuga';
        this.guardando = false;
      }
    });
  }

  atenderFuga(fuga: any): void {
    this.apiService.atenderFuga(fuga.id).subscribe({
      next: () => {
        fuga.estado = 'en_reparacion';
      },
      error: () => {}
    });
  }

  repararFuga(fuga: any): void {
    this.apiService.repararFuga(fuga.id).subscribe({
      next: () => {
        fuga.estado = 'reparada';
      },
      error: () => {}
    });
  }

  eliminarFuga(fuga: any): void {
    if (!confirm(`Eliminar registro de fuga en ${fuga.ubicacion}?`)) return;
    this.apiService.eliminarFuga(fuga.id).subscribe({
      next: () => { this.cargarDatos(); },
      error: () => {}
    });
  }

  cancelar(): void {
    this.tabActual = 'resumen';
    this.error = '';
    this.modoEdicionSector = false;
    this.sectorEditandoId = null;
  }

  getEstadoSectorColor(estado: string): string {
    const colores: Record<string, string> = {
      activo: '#27ae60',
      alerta: '#f39c12',
      critico: '#e74c3c',
      mantenimiento: '#9b59b6',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoSectorLabel(estado: string): string {
    const labels: Record<string, string> = {
      activo: 'Activo',
      alerta: 'Alerta',
      critico: 'Critico',
      mantenimiento: 'Mantenimiento',
    };
    return labels[estado] || estado;
  }

  getEstadoFugaColor(estado: string): string {
    const colores: Record<string, string> = {
      detectada: '#e74c3c',
      en_reparacion: '#f39c12',
      reparada: '#27ae60',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoFugaLabel(estado: string): string {
    const labels: Record<string, string> = {
      detectada: 'Detectada',
      en_reparacion: 'En reparacion',
      reparada: 'Reparada',
    };
    return labels[estado] || estado;
  }

  getSeveridadColor(severidad: string): string {
    const colores: Record<string, string> = {
      leve: '#27ae60',
      moderada: '#f39c12',
      grave: '#e74c3c',
    };
    return colores[severidad] || '#94b5cc';
  }

  getPresionColor(presion: number): string {
    if (presion >= 40 && presion <= 60) return '#27ae60';
    if (presion >= 30 && presion < 40) return '#f39c12';
    if (presion === 0) return '#7f8c8d';
    return '#e74c3c';
  }

  getPresionBarra(presion: number): number {
    return Math.min((presion / 80) * 100, 100);
  }
}