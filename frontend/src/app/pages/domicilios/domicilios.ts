import { Component, OnInit, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';
import {
  validarNombrePropio, validarCI, validarTelefono, validarEmail, validarDireccion
} from '../../shared/validaciones';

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
  usuarioId?: number | null;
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

  tanquesDomiciliarios: any[] = [];
  clientes: any[] = [];

  ngOnInit(): void {
    this.cargarDomicilios();
    this.apiService.getTanques().subscribe({
      next: (t) => (this.tanquesDomiciliarios = t), error: () => {}
    });
    this.apiService.getUsuarios().subscribe({
      next: (u) => (this.clientes = u.filter(x => x.rol === 'usuario' && x.activo !== false)),
      error: () => {}
    });
  }

  // Buscador de tanque: se escribe una parte del nombre y se elige de la lista
  busquedaTanque = '';
  mostrarListaTanques = false;

  get tanquesBusqueda(): any[] {
    const q = this.busquedaTanque.trim().toLowerCase();
    return this.tanquesElegibles.filter(t =>
      !q || t.nombre.toLowerCase().includes(q) || (t.zona || '').toLowerCase().includes(q));
  }

  // Un domicilio puede tener varios tanques (se guardan como "A | B | C")
  get tanquesDelForm(): string[] {
    return (this.formulario.tanqueAsignado || '').split('|').map(n => n.trim()).filter(Boolean);
  }

  private fijarTanques(lista: string[]): void {
    this.formulario.tanqueAsignado = lista.length ? lista.join(' | ') : undefined;
  }

  elegirTanque(t: any): void {
    if (!this.tanquesDelForm.includes(t.nombre)) this.fijarTanques([...this.tanquesDelForm, t.nombre]);
    this.busquedaTanque = '';
    this.mostrarListaTanques = false;
  }

  quitarTanque(nombre: string): void {
    this.fijarTanques(this.tanquesDelForm.filter(n => n !== nombre));
  }

  // Casilla "este domicilio tiene varios tanques": crea N tanques nuevos al guardar
  variosTanques = false;
  cantidadTanques = 2;

  // ---- Buscador de cliente (cuenta de usuario ya creada) ----
  busquedaCliente = '';
  mostrarListaClientes = false;

  get clientesBusqueda(): any[] {
    const q = this.busquedaCliente.trim().toLowerCase();
    return this.clientes.filter(c =>
      !q || `${c.nombre} ${c.apellido} ${c.email} ${c.ci || ''}`.toLowerCase().includes(q)).slice(0, 30);
  }

  get clienteElegido(): any | null {
    return this.clientes.find(c => c.id === this.formulario.usuarioId) || null;
  }

  elegirCliente(c: any): void {
    this.formulario.usuarioId = c.id;
    this.formulario.nombre = c.nombre;
    this.formulario.apellido = c.apellido;
    this.formulario.email = c.email;
    this.formulario.ci = c.ci || this.formulario.ci || '';
    this.formulario.telefono = c.telefono || this.formulario.telefono || '';
    this.busquedaCliente = '';
    this.mostrarListaClientes = false;
    this.error = '';
  }

  quitarCliente(): void {
    this.formulario.usuarioId = null;
    this.formulario.nombre = '';
    this.formulario.apellido = '';
    this.formulario.email = '';
    this.formulario.ci = '';
    this.formulario.telefono = '';
  }

  cerrarListaClientes(): void {
    setTimeout(() => { this.mostrarListaClientes = false; this.cdr.detectChanges(); }, 150);
  }

  cerrarListaTanques(): void {
    // pequeño retraso para que el clic en una opcion se registre antes de cerrar
    setTimeout(() => { this.mostrarListaTanques = false; this.cdr.detectChanges(); }, 150);
  }

  tanqueEnLista(nombre: string): boolean {
    return this.tanquesElegibles.some(t => t.nombre === nombre);
  }

  // Tanques que se pueden elegir: los libres y el que ya tiene este domicilio
  get tanquesElegibles(): any[] {
    const ocupados = new Set(
      this.domicilios.filter(d => d.id !== this.formulario.id && d.tanqueAsignado)
        .flatMap(d => (d.tanqueAsignado as string).split('|').map(n => n.trim()))
    );
    const yaElegidos = new Set(this.tanquesDelForm);
    const zona = this.formulario.zona;
    return this.tanquesDomiciliarios.filter(t =>
      (t.tipo === 'principal' || !ocupados.has(t.nombre)) && !yaElegidos.has(t.nombre) &&
      (!zona || t.zona === zona));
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
    this.error = '';
    this.busquedaTanque = '';
    this.mostrarListaTanques = false;
    this.busquedaCliente = '';
    this.mostrarListaClientes = false;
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
    this.instalacionMsg = '';
    this.instalacionError = '';
    this.cargarDatosTanque(domicilio);
    this.cdr.detectChanges();
  }

  // ---- Ciclo de instalacion y datos del agua del tanque asignado ----
  instalacionMsg = '';
  instalacionError = '';
  nivelTanque: number | null = null;
  calidadTanque: any = null;

  aguaTanques: { nombre: string; nivel: number; calidad: any }[] = [];

  private cargarDatosTanque(d: Domicilio): void {
    this.aguaTanques = [];
    const nombres = (d.tanqueAsignado || '').split('|').map(n => n.trim()).filter(Boolean);
    if (!nombres.length) return;
    this.apiService.getTanques().subscribe({
      next: (ts) => {
        nombres.forEach((nombre) => {
          const t = ts.find((x: any) => x.nombre === nombre);
          if (!t) return;
          const fila = { nombre, nivel: t.nivelActual, calidad: null as any };
          this.aguaTanques.push(fila);
          this.apiService.getCalidadPorTanque(t.id).subscribe({
            next: (c: any[]) => { fila.calidad = c?.[0] ?? null; this.cdr.detectChanges(); },
            error: () => {}
          });
        });
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  /** Pasa el domicilio al siguiente paso: instalado (con tanque) o activo */
  cambiarEstado(estado: 'pendiente' | 'instalado' | 'activo' | 'inactivo'): void {
    const d = this.domicilioDetalle;
    if (!d) return;
    this.instalacionMsg = '';
    this.instalacionError = '';
    this.apiService.actualizarDomicilio(d.id, { estado }).subscribe({
      next: () => {
        d.estado = estado;
        if (estado === 'instalado' && !d.fechaInstalacion) d.fechaInstalacion = new Date().toLocaleDateString('es');
        this.instalacionMsg = `Estado actualizado: ${this.getEstadoLabel(estado)}.`;
        this.cargarDomicilios();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.instalacionError = mensajeError(err, 'No se pudo cambiar el estado.');
        this.cdr.detectChanges();
      }
    });
  }

  guardarDomicilio(): void {
    if (!this.modoEdicion && !this.formulario.usuarioId) {
      this.error = 'Busca y elige el cliente (usuario) al que pertenece este domicilio. Si aun no tiene cuenta, creala primero en Usuarios.';
      this.cdr.detectChanges();
      return;
    }
    if (!this.formulario.nombre || !this.formulario.apellido ||
        !this.formulario.ci || !this.formulario.zona || !this.formulario.direccion) {
      this.error = 'Completa todos los campos obligatorios';
      this.cdr.detectChanges();
      return;
    }

    const f = this.formulario;
    const invalido =
      validarNombrePropio(f.nombre || '', 'El nombre') ||
      validarNombrePropio(f.apellido || '', 'El apellido') ||
      validarCI(f.ci || '') ||
      validarTelefono(f.telefono || '') ||
      validarEmail(f.email || '', false) ||
      validarDireccion(f.direccion || '');
    if (invalido) {
      this.error = invalido;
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
      email: (this.formulario.email || '').trim(),
      zona: this.formulario.zona,
      direccion: this.formulario.direccion,
      latitud: this.formulario.latitud || this.POTOSI_LAT,
      longitud: this.formulario.longitud || this.POTOSI_LNG,
      estado: this.formulario.estado || 'pendiente',
      tanqueAsignado: this.formulario.tanqueAsignado || null,
      ...(this.variosTanques && !this.modoEdicion ? { cantidadTanques: Number(this.cantidadTanques) } : {}),
      usuarioId: this.formulario.usuarioId || null,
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
          this.error = mensajeError(err, 'No se pudo actualizar el domicilio.');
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
          this.error = mensajeError(err, 'No se pudo crear el domicilio.');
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
