import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { ApiService } from '../../shared/services/api';
import * as L from 'leaflet';

type Vista = 'estado' | 'tanques' | 'domicilio';

@Component({
  selector: 'app-mi-agua',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './mi-agua.html',
  styleUrls: ['./mi-agua.css']
})
export class MiAgua implements OnInit, OnDestroy {

  vista: Vista = 'estado';
  datos: any = null;
  cargando = true;
  guardando = false;
  error = '';
  aviso = '';

  // Reporte de fuga
  fuga = { descripcion: '', severidad: 'leve' };
  enviandoFuga = false;
  avisoFuga = '';
  errorFuga = '';

  reportarFuga(): void {
    if (this.fuga.descripcion.trim().length < 5) {
      this.errorFuga = 'Describe la fuga (mínimo 5 caracteres).';
      return;
    }
    this.enviandoFuga = true;
    this.errorFuga = '';
    this.avisoFuga = '';
    this.apiService.reportarFuga({ descripcion: this.fuga.descripcion.trim(), severidad: this.fuga.severidad }).subscribe({
      next: (r) => {
        this.avisoFuga = r.mensaje;
        this.fuga = { descripcion: '', severidad: 'leve' };
        this.enviandoFuga = false;
      },
      error: (err) => {
        const m = err?.error?.message;
        this.errorFuga = Array.isArray(m) ? m.join('. ') : (m || 'No se pudo enviar el reporte.');
        this.enviandoFuga = false;
      }
    });
  }

  formulario = { zona: '', direccion: '', telefono: '', latitud: null as number | null, longitud: null as number | null };
  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];

  private mapa: L.Map | null = null;
  private marcador: L.Marker | null = null;
  private intervalo: any;

  private readonly veredictos: Record<string, { titulo: string; icono: string }> = {
    consumible: { titulo: 'Agua consumible', icono: '✔' },
    precaucion: { titulo: 'Consumir con precaución', icono: '!' },
    no_consumible: { titulo: 'No consumible', icono: '✖' },
    sin_datos: { titulo: 'Sin datos suficientes', icono: '?' },
  };

  constructor(private route: ActivatedRoute, private apiService: ApiService) {}

  ngOnInit(): void {
    this.vista = this.route.snapshot.data['vista'] || 'estado';
    this.cargar();
    // El estado del agua se refresca solo; el formulario no, para no borrar lo escrito
    if (this.vista !== 'domicilio') {
      this.intervalo = setInterval(() => this.cargar(), 30000);
    }
  }

  private mapaZona: L.Map | null = null;

  /** Mapa con SOLO la zona del cliente (circulo) y su vivienda */
  private dibujarMiZona(): void {
    this.mapaZona?.remove();
    this.mapaZona = null;
    const z = this.datos?.zonaInfo;
    const el = document.getElementById('mapa-mi-zona');
    if (!z || !el) return;
    const mapa = L.map(el, { scrollWheelZoom: false }).setView([z.latitud, z.longitud], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap', maxZoom: 19,
    }).addTo(mapa);
    const circulo = L.circle([z.latitud, z.longitud], { radius: z.radioMetros, color: '#1e90d6', fillColor: '#1e90d6', fillOpacity: 0.2, weight: 2 })
      .bindTooltip(z.nombre, { permanent: true, direction: 'center' }).addTo(mapa);
    const d = this.datos.domicilio;
    let limites = circulo.getBounds();
    if (d?.latitud != null && d?.longitud != null) {
      const icono = L.divIcon({ className: '', html: '<div class="pin-domicilio"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
      L.marker([d.latitud, d.longitud], { icon: icono }).bindTooltip('Tu vivienda').addTo(mapa);
      limites = limites.extend([d.latitud, d.longitud]);
    }
    mapa.fitBounds(limites.pad(0.15));
    this.mapaZona = mapa;
  }

  ngOnDestroy(): void {
    clearInterval(this.intervalo);
    this.mapaZona?.remove();
    this.mapa?.remove();
    this.mapa = null;
  }

  cargar(): void {
    this.apiService.getMiResumen().subscribe({
      next: (datos) => {
        this.datos = datos;
        this.cargando = false;
        this.error = '';
        if (datos.zonasLista?.length) this.zonas = datos.zonasLista;
        if (this.vista === 'domicilio') this.prepararFormulario();
        if (this.vista === 'estado') setTimeout(() => this.dibujarMiZona());
      },
      error: (err) => {
        this.cargando = false;
        this.error = err.status === 0
          ? 'No se pudo conectar con el servidor.'
          : 'No se pudo cargar tu información.';
      }
    });
  }

  titulo(veredicto: string): string {
    return this.veredictos[veredicto]?.titulo || veredicto;
  }

  icono(veredicto: string): string {
    return this.veredictos[veredicto]?.icono || '?';
  }

  private prepararFormulario(): void {
    const d = this.datos.domicilio;
    this.formulario = {
      zona: d?.zona || this.datos.zona || '',
      direccion: d?.direccion || '',
      telefono: this.datos.usuario.telefono || '',
      latitud: d?.latitud ?? null,
      longitud: d?.longitud ?? null,
    };
    setTimeout(() => this.iniciarMapa());
  }

  private iniciarMapa(): void {
    if (this.mapa || !document.getElementById('mapa-domicilio')) return;
    const { latitud, longitud } = this.formulario;
    const centro: L.LatLngTuple = latitud != null && longitud != null
      ? [latitud, longitud] : [-19.5836, -65.7531]; // Potosí

    this.mapa = L.map('mapa-domicilio', { center: centro, zoom: 15 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors', maxZoom: 19,
    }).addTo(this.mapa);
    if (latitud != null) this.marcar(centro[0], centro[1]);
    this.mapa.on('click', (e: L.LeafletMouseEvent) => this.marcar(e.latlng.lat, e.latlng.lng));
    setTimeout(() => this.mapa?.invalidateSize(), 200);
  }

  private marcar(lat: number, lng: number): void {
    this.formulario.latitud = Number(lat.toFixed(6));
    this.formulario.longitud = Number(lng.toFixed(6));
    if (this.marcador) {
      this.marcador.setLatLng([lat, lng]);
      return;
    }
    const icono = L.divIcon({ className: '', html: '<div class="pin-domicilio"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
    this.marcador = L.marker([lat, lng], { icon: icono }).addTo(this.mapa!);
  }

  guardar(): void {
    this.aviso = '';
    this.error = '';
    const { zona, direccion, telefono, latitud, longitud } = this.formulario;
    if (!zona || !direccion.trim()) {
      this.error = 'Selecciona tu zona e ingresa tu dirección.';
      return;
    }
    this.guardando = true;
    this.apiService.guardarMiDomicilio({
      zona,
      direccion: direccion.trim(),
      telefono: telefono.trim(),
      latitud: latitud ?? undefined,
      longitud: longitud ?? undefined,
    }).subscribe({
      next: (datos) => {
        this.datos = datos;
        this.guardando = false;
        this.aviso = 'Domicilio guardado.';
      },
      error: (err) => {
        this.guardando = false;
        const msg = err.error?.message;
        this.error = Array.isArray(msg) ? msg.join('. ') : (msg || 'No se pudo guardar.');
      }
    });
  }
}
