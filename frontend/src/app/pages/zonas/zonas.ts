import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';

interface Zona {
  id: number;
  nombre: string;
  descripcion: string;
  sector: string;
  totalDomicilios: number;
  domiciliosActivos: number;
  tanquesAsignados: string[];
  nivelPromedio: number;
  cobertura: number;
  consumoMensual: number;
  estado: 'activa' | 'alerta' | 'critica';
  clasificacion: 'prioritaria' | 'normal' | 'secundaria';
  coordenadas: { lat: number; lng: number };
  poblacion: number;
  radioMetros?: number;
  latitud?: number;
  longitud?: number;
}

interface ConsumoZona {
  zona: string;
  enero: number;
  febrero: number;
  marzo: number;
  abril: number;
  mayo: number;
  junio: number;
}

@Component({
  selector: 'app-zonas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './zonas.html',
  styleUrls: ['./zonas.css']
})
export class Zonas implements OnInit, OnDestroy {

  vistaActual: 'lista' | 'formulario' | 'detalle' | 'mapa' = 'lista';
  filtroEstado: 'todos' | 'activa' | 'alerta' | 'critica' = 'todos';
  filtroClasificacion: 'todos' | 'prioritaria' | 'normal' | 'secundaria' = 'todos';
  busqueda = '';
  modoEdicion = false;
  mostrarModalEliminar = false;
  zonaAEliminar: Zona | null = null;
  zonaDetalle: Zona | null = null;
  cargando = false;
  error = '';

  zonas: Zona[] = [];
  formulario: Partial<Zona> = {};

  // Datos simulados de consumo historico
  // TODO: reemplazar con datos reales desde PostgreSQL
  consumoHistorico: ConsumoZona[] = [
    { zona: 'Zona Norte', enero: 1180, febrero: 1240, marzo: 1210, abril: 1190, mayo: 1240, junio: 1260 },
    { zona: 'Zona Sur', enero: 920, febrero: 890, marzo: 870, abril: 850, mayo: 890, junio: 910 },
    { zona: 'Zona Centro', enero: 1520, febrero: 1580, marzo: 1560, abril: 1540, mayo: 1580, junio: 1600 },
    { zona: 'Zona Este', enero: 700, febrero: 720, marzo: 710, abril: 690, mayo: 720, junio: 740 },
    { zona: 'Zona Oeste', enero: 360, febrero: 380, marzo: 370, abril: 350, mayo: 380, junio: 390 },
  ];

  meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'];

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const estado: Record<string, 'todos' | 'critica'> = { lista: 'todos', criticas: 'critica', consumo: 'todos' };
      if (estado[sub]) this.filtroEstado = estado[sub];
      this.filtroClasificacion = sub === 'priorizacion' ? 'prioritaria' : 'todos';
    });
  }

  ngOnInit(): void {
    this.cargarZonas();
  }

  ngOnDestroy(): void {
    this.destruirMapas();
  }

  // ---- Mapa de zonas: cada zona es un circulo de su propio color ----
  private mapaZonas: L.Map | null = null;
  private mapaForm: L.Map | null = null;
  private circuloForm: L.Circle | null = null;
  tanquesMapa: any[] = [];

  readonly paleta = ['#1e90d6', '#27ae60', '#f39c12', '#9b59b6', '#e74c3c', '#16a085', '#e67e22', '#2c3e50'];

  colorZona(z: Zona): string {
    const i = Math.max(0, this.zonas.findIndex(x => x.id === z.id));
    return this.paleta[i % this.paleta.length];
  }

  private destruirMapas(): void {
    this.mapaZonas?.remove(); this.mapaZonas = null;
    this.mapaForm?.remove(); this.mapaForm = null;
    this.circuloForm = null;
  }

  verMapa(): void {
    this.destruirMapas();
    this.vistaActual = 'mapa';
    this.apiService.getTanques().subscribe({
      next: (t) => { this.tanquesMapa = t; this.dibujarMapaZonas(); },
      error: () => setTimeout(() => this.dibujarMapaZonas(), 0)
    });
  }

  private dibujarMapaZonas(): void {
    setTimeout(() => {
      const el = document.getElementById('mapa-zonas');
      if (!el || this.mapaZonas) return;
      const mapa = L.map(el).setView([-19.5836, -65.7531], 13);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap', maxZoom: 19,
      }).addTo(mapa);
      const limites: L.LatLngExpression[] = [];
      this.zonas.forEach(z => {
        if (z.latitud == null || z.longitud == null) return;
        const color = this.colorZona(z);
        const centro: L.LatLngExpression = [z.latitud, z.longitud];
        limites.push(centro);
        const reservas = this.tanquesMapa.filter(t => t.zona === z.nombre && t.tipo === 'principal');
        const popup = `<b>${z.nombre}</b><br/>Domicilios: ${z.totalDomicilios}` +
          `<br/>Nivel promedio: ${z.nivelPromedio}%` +
          `<br/>Reservas: ${reservas.length ? reservas.map(r => `${r.nombre} (${r.nivelActual}%)`).join(', ') : 'ninguna'}`;
        L.circle(centro, { radius: z.radioMetros || 800, color, fillColor: color, fillOpacity: 0.25, weight: 2 })
          .addTo(mapa).bindPopup(popup);
        L.marker(centro, {
          icon: L.divIcon({
            className: '', iconSize: [0, 0],
            html: `<span style="background:${color};color:#fff;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;white-space:nowrap;transform:translate(-50%,-50%);display:inline-block">${z.nombre}</span>`,
          }),
        }).addTo(mapa);
      });
      if (limites.length > 1) mapa.fitBounds(L.latLngBounds(limites).pad(0.3));
      this.mapaZonas = mapa;
    }, 0);
  }

  /** Mapa del formulario: clic = nueva ubicacion del centro de la zona */
  private iniciarMapaForm(): void {
    setTimeout(() => {
      const el = document.getElementById('mapa-form-zona');
      if (!el || this.mapaForm) return;
      const lat = this.formulario.latitud ?? -19.5836;
      const lng = this.formulario.longitud ?? -65.7531;
      const mapa = L.map(el).setView([lat, lng], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap', maxZoom: 19,
      }).addTo(mapa);
      // Zonas ya creadas (tenues y con su nombre) para no repetir ni solapar por error
      this.zonas.filter(z => z.id !== this.formulario.id && z.latitud != null && z.longitud != null).forEach(z => {
        const color = this.colorZona(z);
        L.circle([z.latitud as number, z.longitud as number], { radius: z.radioMetros || 800, color, fillColor: color, fillOpacity: 0.08, weight: 1, dashArray: '4' })
          .bindTooltip(z.nombre, { permanent: true, direction: 'center', className: 'tip-zona' }).addTo(mapa);
      });
      const dibujar = () => {
        this.circuloForm?.remove();
        if (this.formulario.latitud == null || this.formulario.longitud == null) return;
        this.circuloForm = L.circle([this.formulario.latitud, this.formulario.longitud], {
          radius: this.formulario.radioMetros || 800, color: '#1e90d6', fillOpacity: 0.25,
        }).addTo(mapa);
      };
      mapa.on('click', (e: L.LeafletMouseEvent) => {
        this.formulario.latitud = Math.round(e.latlng.lat * 1e6) / 1e6;
        this.formulario.longitud = Math.round(e.latlng.lng * 1e6) / 1e6;
        dibujar();
      });
      this.redibujarCirculo = dibujar;
      dibujar();
      this.mapaForm = mapa;
    }, 0);
  }
  redibujarCirculo: () => void = () => {};

  cargarZonas(): void {
    this.cargando = true;
    this.apiService.getZonas().subscribe({
      next: (zonas) => {
        this.zonas = zonas.map(z => ({
          ...z,
          tanquesAsignados: z.tanquesAsignados || [],
          coordenadas: {
            lat: z.latitud || -19.5836,
            lng: z.longitud || -65.7531,
          },
        }));
        this.cargando = false;
      },
      error: () => { this.cargando = false; }
    });
  }

  get zonasFiltradas(): Zona[] {
    return this.zonas.filter(z => {
      const coincideEstado = this.filtroEstado === 'todos' || z.estado === this.filtroEstado;
      const coincideClasificacion = this.filtroClasificacion === 'todos' ||
        z.clasificacion === this.filtroClasificacion;
      const coincideBusqueda = !this.busqueda ||
        z.nombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        z.sector.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideEstado && coincideClasificacion && coincideBusqueda;
    });
  }

  get totalDomicilios(): number {
    return this.zonas.reduce((acc, z) => acc + (z.totalDomicilios || 0), 0);
  }

  get totalPoblacion(): number {
    return this.zonas.reduce((acc, z) => acc + (z.poblacion || 0), 0);
  }

  get coberturaPromedio(): number {
    if (!this.zonas.length) return 0;
    return Math.round(
      this.zonas.reduce((acc, z) => acc + (z.cobertura || 0), 0) / this.zonas.length
    );
  }

  get consumoTotal(): number {
    return this.zonas.reduce((acc, z) => acc + (z.consumoMensual || 0), 0);
  }

  get maxConsumo(): number {
    const todos = this.consumoHistorico.flatMap(c =>
      [c.enero, c.febrero, c.marzo, c.abril, c.mayo, c.junio]
    );
    return Math.max(...todos);
  }

  getConsumoMes(zona: ConsumoZona, mes: number): number {
    const valores = [zona.enero, zona.febrero, zona.marzo, zona.abril, zona.mayo, zona.junio];
    return valores[mes];
  }

  getBarraAltura(zona: ConsumoZona, mes: number): number {
    return (this.getConsumoMes(zona, mes) / this.maxConsumo) * 100;
  }

  abrirFormulario(zona?: Zona): void {
    this.error = '';
    if (zona) {
      this.modoEdicion = true;
      this.formulario = { ...zona };
    } else {
      this.modoEdicion = false;
      this.formulario = {
        estado: 'activa',
        clasificacion: 'normal',
        nivelPromedio: 0,
        cobertura: 0,
        consumoMensual: 0,
        totalDomicilios: 0,
        domiciliosActivos: 0,
        poblacion: 0,
        radioMetros: 800,
      };
    }
    this.destruirMapas();
    this.vistaActual = 'formulario';
    this.iniciarMapaForm();
  }

  verDetalle(zona: Zona): void {
    this.zonaDetalle = zona;
    this.vistaActual = 'detalle';
  }

  private normalizar(t: string): string {
    return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  /** Zona ya creada con el mismo nombre (sin importar mayusculas ni tildes), distinta a la que se edita */
  get zonaRepetida(): Zona | null {
    const n = this.normalizar(this.formulario.nombre || '');
    if (!n) return null;
    return this.zonas.find(z => z.id !== this.formulario.id && this.normalizar(z.nombre) === n) || null;
  }

  /** Zonas que ya existen y se parecen al nombre que se esta escribiendo */
  get nombresParecidos(): string { return this.zonasParecidas.map(z => z.nombre).join(', '); }

  get zonasParecidas(): Zona[] {
    const n = this.normalizar(this.formulario.nombre || '');
    if (n.length < 3) return [];
    return this.zonas.filter(z => z.id !== this.formulario.id && this.normalizar(z.nombre) !== n &&
      (this.normalizar(z.nombre).includes(n) || n.includes(this.normalizar(z.nombre))));
  }

  guardarZona(): void {
    const f = this.formulario;
    const nombre = (f.nombre || '').trim();
    if (this.zonaRepetida) { this.error = `Ya existe la zona "${this.zonaRepetida.nombre}". Usa otro nombre.`; return; }
    if (nombre.length < 3) { this.error = 'El nombre de la zona debe tener al menos 3 caracteres.'; return; }
    if (!(f.sector || '').trim()) { this.error = 'Escribe el sector (Norte, Sur, Centro...).'; return; }
    if (f.latitud == null || f.longitud == null) {
      this.error = 'Marca el centro de la zona haciendo clic en el mapa.';
      return;
    }
    const radio = Number(f.radioMetros || 0);
    if (!(radio >= 100 && radio <= 20000)) { this.error = 'El radio debe estar entre 100 y 20000 metros.'; return; }
    if ((f.poblacion ?? 0) < 0 || (f.consumoMensual ?? 0) < 0) { this.error = 'Poblacion y consumo no pueden ser negativos.'; return; }

    this.cargando = true;
    this.error = '';

    // Domicilios, cobertura y nivel promedio los calcula el sistema solo
    const datos = {
      nombre,
      descripcion: f.descripcion,
      sector: f.sector!.trim(),
      estado: f.estado || 'activa',
      clasificacion: f.clasificacion || 'normal',
      consumoMensual: f.consumoMensual || 0,
      poblacion: f.poblacion || 0,
      latitud: f.latitud,
      longitud: f.longitud,
      radioMetros: radio,
    };

    if (this.modoEdicion && this.formulario.id) {
      this.apiService.actualizarZona(this.formulario.id, datos).subscribe({
        next: () => {
          this.cargarZonas();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
        },
        error: (err) => {
          this.error = mensajeError(err, 'Error al actualizar zona');
          this.cargando = false;
        }
      });
    } else {
      this.apiService.crearZona(datos).subscribe({
        next: () => {
          this.cargarZonas();
          this.vistaActual = 'lista';
          this.formulario = {};
          this.cargando = false;
        },
        error: (err) => {
          this.error = mensajeError(err, 'Error al crear zona');
          this.cargando = false;
        }
      });
    }
  }

  confirmarEliminar(zona: Zona): void {
    this.zonaAEliminar = zona;
    this.mostrarModalEliminar = true;
  }

  eliminarZona(): void {
    if (!this.zonaAEliminar) return;
    this.apiService.eliminarZona(this.zonaAEliminar.id).subscribe({
      next: () => {
        this.cargarZonas();
        this.mostrarModalEliminar = false;
        this.zonaAEliminar = null;
      },
      error: (err) => {
        this.mostrarModalEliminar = false;
        this.error = mensajeError(err, 'No se pudo eliminar la zona.');
      }
    });
  }

  cancelar(): void {
    this.destruirMapas();
    this.vistaActual = 'lista';
    this.formulario = {};
    this.mostrarModalEliminar = false;
    this.zonaAEliminar = null;
    this.zonaDetalle = null;
    this.error = '';
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      activa: '#27ae60',
      alerta: '#f39c12',
      critica: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      activa: 'Activa',
      alerta: 'Alerta',
      critica: 'Critica',
    };
    return labels[estado] || estado;
  }

  getClasificacionColor(clasificacion: string): string {
    const colores: Record<string, string> = {
      prioritaria: '#e74c3c',
      normal: '#1e90d6',
      secundaria: '#7f8c8d',
    };
    return colores[clasificacion] || '#94b5cc';
  }

  getClasificacionLabel(clasificacion: string): string {
    const labels: Record<string, string> = {
      prioritaria: 'Prioritaria',
      normal: 'Normal',
      secundaria: 'Secundaria',
    };
    return labels[clasificacion] || clasificacion;
  }

  getNivelColor(nivel: number): string {
    if (nivel >= 50) return '#27ae60';
    if (nivel >= 25) return '#f39c12';
    return '#e74c3c';
  }

  getConsumoZona(nombreZona: string): ConsumoZona | undefined {
    return this.consumoHistorico.find(c => c.zona === nombreZona);
  }
}