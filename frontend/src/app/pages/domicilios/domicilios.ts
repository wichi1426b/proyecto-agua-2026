import { Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

const iconDefault = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});
L.Marker.prototype.options.icon = iconDefault;

interface Domicilio {
  id: number;
  nombre: string;
  apellido: string;
  ci: string;
  telefono: string;
  email: string;
  zona: string;
  direccion: string;
  latitud: number;
  longitud: number;
  estado: 'pendiente' | 'instalado' | 'activo' | 'inactivo';
  fechaRegistro: string;
  fechaInstalacion?: string;
  tanqueAsignado?: string;
  nivelActual?: number;
}

@Component({
  selector: 'app-domicilios',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './domicilios.html',
  styleUrls: ['./domicilios.css']
})
export class Domicilios implements OnInit, AfterViewInit, OnDestroy {

  vistaActual: 'lista' | 'mapa' | 'formulario' | 'detalle' = 'lista';
  filtroEstado: 'todos' | 'pendiente' | 'instalado' | 'activo' | 'inactivo' = 'todos';
  filtroZona = 'todos';
  busqueda = '';
  modoEdicion = false;
  mostrarModalEliminar = false;
  domicilioAEliminar: Domicilio | null = null;
  domicilioDetalle: Domicilio | null = null;
  cargando = false;
  error = '';

  private mapa: L.Map | null = null;
  private marcadores: L.Marker[] = [];
  private marcadorFormulario: L.Marker | null = null;
  private mapaFormulario: L.Map | null = null;

  readonly POTOSI_LAT = -19.5836;
  readonly POTOSI_LNG = -65.7531;

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];
  domicilios: Domicilio[] = [];
  formulario: Partial<Domicilio> = {};

  constructor(
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const estado: Record<string, 'todos' | 'pendiente' | 'instalado'> = {
        lista: 'todos', mapa: 'todos', nuevo: 'todos', solicitudes: 'pendiente', instalaciones: 'instalado',
      };
      if (estado[sub]) this.filtroEstado = estado[sub];
      // Las vistas con mapa necesitan que el componente ya este dibujado
      if (sub === 'mapa') setTimeout(() => this.cambiarVista('mapa'));
      else if (sub === 'nuevo') setTimeout(() => this.abrirFormulario());
      else if (sub) this.vistaActual = 'lista';
    });
  }

  ngOnInit(): void {
    this.cargarDomicilios();
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    this.destruirMapas();
  }

  cargarDomicilios(): void {
    this.cargando = true;
    this.apiService.getDomicilios().subscribe({
      next: (domicilios) => {
        this.domicilios = domicilios.map(d => ({
          ...d,
          fechaRegistro: new Date(d.fechaRegistro).toLocaleDateString('es'),
          fechaInstalacion: d.fechaInstalacion
            ? new Date(d.fechaInstalacion).toLocaleDateString('es')
            : undefined,
        }));
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  get domiciliosFiltrados(): Domicilio[] {
    return this.domicilios.filter(d => {
      const coincideEstado = this.filtroEstado === 'todos' || d.estado === this.filtroEstado;
      const coincideZona = this.filtroZona === 'todos' || d.zona === this.filtroZona;
      const coincideBusqueda = !this.busqueda ||
        `${d.nombre} ${d.apellido}`.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        d.ci.includes(this.busqueda) ||
        d.direccion.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideEstado && coincideZona && coincideBusqueda;
    });
  }

  get totalActivos(): number { return this.domicilios.filter(d => d.estado === 'activo').length; }
  get totalPendientes(): number { return this.domicilios.filter(d => d.estado === 'pendiente').length; }
  get totalInstalados(): number { return this.domicilios.filter(d => d.estado === 'instalado').length; }
  get totalInactivos(): number { return this.domicilios.filter(d => d.estado === 'inactivo').length; }

  cambiarVista(vista: 'lista' | 'mapa' | 'formulario' | 'detalle'): void {
    this.vistaActual = vista;
    this.cdr.detectChanges();
    if (vista === 'mapa') {
      setTimeout(() => this.iniciarMapaLista(), 300);
    } else {
      this.destruirMapa();
    }
  }

  iniciarMapaLista(): void {
    if (this.mapa) return;
    this.mapa = L.map('mapa-domicilios', {
      center: [this.POTOSI_LAT, this.POTOSI_LNG],
      zoom: 14,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.mapa);
    this.domicilios.forEach(d => this.agregarMarcador(d));
    setTimeout(() => this.mapa?.invalidateSize(), 200);
  }

  agregarMarcador(d: Domicilio): void {
    if (!this.mapa || !d.latitud || !d.longitud) return;
    const color = this.getEstadoColor(d.estado);
    const icono = L.divIcon({
      className: '',
      html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>`,
      iconSize: [14, 14],
      iconAnchor: [7, 7],
    });
    const marcador = L.marker([d.latitud, d.longitud], { icon: icono })
      .addTo(this.mapa!)
      .bindPopup(`
        <div style="font-family:'DM Sans',sans-serif;min-width:180px;">
          <strong>${d.nombre} ${d.apellido}</strong><br>
          <span style="font-size:12px;color:#555">${d.direccion}</span><br>
          <span style="font-size:11px;color:#888">${d.zona}</span><br>
          <span style="font-size:10px;font-weight:600;color:${color}">
            ${this.getEstadoLabel(d.estado)}
          </span>
        </div>
      `);
    this.marcadores.push(marcador);
  }

  destruirMapa(): void {
    if (this.mapa) {
      this.mapa.remove();
      this.mapa = null;
      this.marcadores = [];
    }
  }

  destruirMapaFormulario(): void {
    if (this.mapaFormulario) {
      this.mapaFormulario.remove();
      this.mapaFormulario = null;
      this.marcadorFormulario = null;
    }
  }

  destruirMapas(): void {
    this.destruirMapa();
    this.destruirMapaFormulario();
  }

  iniciarMapaFormulario(): void {
    if (this.mapaFormulario) return;
    this.mapaFormulario = L.map('mapa-formulario', {
      center: [this.POTOSI_LAT, this.POTOSI_LNG],
      zoom: 14,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.mapaFormulario);

    if (this.formulario.latitud && this.formulario.longitud) {
      this.marcadorFormulario = L.marker(
        [this.formulario.latitud, this.formulario.longitud],
        { draggable: true }
      ).addTo(this.mapaFormulario);
      this.mapaFormulario.setView(
        [this.formulario.latitud, this.formulario.longitud], 15
      );
      this.marcadorFormulario.on('dragend', (e: any) => {
        this.formulario.latitud = parseFloat(e.target.getLatLng().lat.toFixed(6));
        this.formulario.longitud = parseFloat(e.target.getLatLng().lng.toFixed(6));
        this.cdr.detectChanges();
      });
    }

    this.mapaFormulario.on('click', (e: L.LeafletMouseEvent) => {
      this.formulario.latitud = parseFloat(e.latlng.lat.toFixed(6));
      this.formulario.longitud = parseFloat(e.latlng.lng.toFixed(6));
      if (this.marcadorFormulario) {
        this.marcadorFormulario.setLatLng([e.latlng.lat, e.latlng.lng]);
      } else {
        this.marcadorFormulario = L.marker(
          [e.latlng.lat, e.latlng.lng], { draggable: true }
        ).addTo(this.mapaFormulario!);
        this.marcadorFormulario.on('dragend', (ev: any) => {
          this.formulario.latitud = parseFloat(ev.target.getLatLng().lat.toFixed(6));
          this.formulario.longitud = parseFloat(ev.target.getLatLng().lng.toFixed(6));
          this.cdr.detectChanges();
        });
      }
      this.cdr.detectChanges();
    });

    setTimeout(() => this.mapaFormulario?.invalidateSize(), 200);
  }

  abrirFormulario(domicilio?: Domicilio): void {
    this.destruirMapas();
    if (domicilio) {
      this.modoEdicion = true;
      this.formulario = { ...domicilio };
    } else {
      this.modoEdicion = false;
      this.formulario = {
        estado: 'pendiente',
        fechaRegistro: new Date().toISOString().split('T')[0],
      };
    }
    this.vistaActual = 'formulario';
    this.cdr.detectChanges();
    setTimeout(() => this.iniciarMapaFormulario(), 300);
  }

  verDetalle(domicilio: Domicilio): void {
    this.domicilioDetalle = domicilio;
    this.vistaActual = 'detalle';
    this.cdr.detectChanges();
  }

  guardarDomicilio(): void {
    if (!this.formulario.nombre || !this.formulario.apellido ||
        !this.formulario.ci || !this.formulario.zona || !this.formulario.direccion) {
      this.error = 'Completa todos los campos obligatorios';
      this.cdr.detectChanges();
      return;
    }

    this.cargando = true;
    this.error = '';

    const datos = {
      nombre: this.formulario.nombre,
      apellido: this.formulario.apellido,
      ci: this.formulario.ci,
      telefono: this.formulario.telefono,
      email: this.formulario.email || '',
      zona: this.formulario.zona,
      direccion: this.formulario.direccion,
      latitud: this.formulario.latitud || this.POTOSI_LAT,
      longitud: this.formulario.longitud || this.POTOSI_LNG,
      estado: this.formulario.estado || 'pendiente',
      tanqueAsignado: this.formulario.tanqueAsignado,
    };

    if (this.modoEdicion && this.formulario.id) {
      this.apiService.actualizarDomicilio(this.formulario.id, datos).subscribe({
        next: () => {
          this.cargarDomicilios();
          this.destruirMapaFormulario();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al actualizar domicilio';
          this.cargando = false;
          this.cdr.detectChanges();
        }
      });
    } else {
      this.apiService.crearDomicilio(datos).subscribe({
        next: () => {
          this.cargarDomicilios();
          this.destruirMapaFormulario();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al crear domicilio';
          this.cargando = false;
          this.cdr.detectChanges();
        }
      });
    }
  }

  confirmarEliminar(domicilio: Domicilio): void {
    this.domicilioAEliminar = domicilio;
    this.mostrarModalEliminar = true;
    this.cdr.detectChanges();
  }

  eliminarDomicilio(): void {
    if (!this.domicilioAEliminar) return;
    this.apiService.eliminarDomicilio(this.domicilioAEliminar.id).subscribe({
      next: () => {
        this.cargarDomicilios();
        this.mostrarModalEliminar = false;
        this.domicilioAEliminar = null;
        this.cdr.detectChanges();
      },
      error: () => {
        this.mostrarModalEliminar = false;
        this.cdr.detectChanges();
      }
    });
  }

  cancelar(): void {
    this.destruirMapaFormulario();
    this.vistaActual = 'lista';
    this.formulario = {};
    this.mostrarModalEliminar = false;
    this.domicilioAEliminar = null;
    this.domicilioDetalle = null;
    this.error = '';
    this.cdr.detectChanges();
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      activo: '#27ae60',
      instalado: '#1e90d6',
      pendiente: '#f39c12',
      inactivo: '#7f8c8d',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      activo: 'Activo',
      instalado: 'Instalado',
      pendiente: 'Pendiente',
      inactivo: 'Inactivo',
    };
    return labels[estado] || estado;
  }
}
