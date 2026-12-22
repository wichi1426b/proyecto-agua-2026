import { ChangeDetectorRef, Component, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../shared/services/api';
import * as L from 'leaflet';

// Fix iconos Leaflet con Angular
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

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './registro.html',
  styleUrls: ['./registro.css']
})
export class Registro implements AfterViewInit, OnDestroy {

  paso = 1;
  cargando = false;
  error = '';

  // Paso 1
  nombre = '';
  apellido = '';
  ci = '';
  telefono = '';
  email = '';
  password = '';
  confirmarPassword = '';
  codigoInvitacion = '';
  mostrarPassword = false;

  // Paso 2
  zona = '';
  direccion = '';
  latitud: number | null = null;
  longitud: number | null = null;

  // Leaflet
  private mapa: L.Map | null = null;
  private marcador: L.Marker | null = null;

  // Coordenadas centro de Potosí, Bolivia
  private readonly POTOSI_LAT = -19.5836;
  private readonly POTOSI_LNG = -65.7531;
  private readonly POTOSI_ZOOM = 14;

  zonas = [
    'Zona Norte',
    'Zona Sur',
    'Zona Centro',
    'Zona Este',
    'Zona Oeste',
  ];

  constructor(
    private router: Router,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngAfterViewInit(): void {
    if (this.paso === 2) {
      setTimeout(() => this.iniciarMapa(), 100);
    }
  }

  ngOnDestroy(): void {
    this.destruirMapa();
  }

  iniciarMapa(): void {
    if (this.mapa) return;

    this.mapa = L.map('mapa-leaflet', {
      center: [this.POTOSI_LAT, this.POTOSI_LNG],
      zoom: this.POTOSI_ZOOM,
      zoomControl: true,
    });

    // Capa OpenStreetMap
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.mapa);

    // TODO: agregar capa con zonas de distribución de agua de Potosí
    // cuando se tenga los datos GeoJSON de las zonas

    // Clic en el mapa para seleccionar ubicación
    this.mapa.on('click', (e: L.LeafletMouseEvent) => {
      this.latitud = parseFloat(e.latlng.lat.toFixed(6));
      this.longitud = parseFloat(e.latlng.lng.toFixed(6));
      this.colocarMarcador(e.latlng.lat, e.latlng.lng);
      this.cdr.markForCheck();
    });

    // Forzar redibujado
    setTimeout(() => this.mapa?.invalidateSize(), 200);
  }

  colocarMarcador(lat: number, lng: number): void {
    if (this.marcador) {
      this.marcador.setLatLng([lat, lng]);
    } else {
      this.marcador = L.marker([lat, lng], { draggable: true })
        .addTo(this.mapa!)
        .bindPopup('📍 Mi domicilio')
        .openPopup();

      // TODO: al arrastrar el marcador también actualizar coordenadas
      this.marcador.on('dragend', (e: any) => {
        const pos = e.target.getLatLng();
        this.latitud = parseFloat(pos.lat.toFixed(6));
        this.longitud = parseFloat(pos.lng.toFixed(6));
        this.cdr.markForCheck();
      });
    }
  }

  destruirMapa(): void {
    if (this.mapa) {
      this.mapa.remove();
      this.mapa = null;
      this.marcador = null;
    }
  }

  siguientePaso(): void {
    this.error = '';

    if (this.paso === 1) {
      if (!this.nombre || !this.apellido || !this.ci || !this.email || !this.password) {
        this.error = 'Por favor completa todos los campos obligatorios.';
        return;
      }
      if (this.password !== this.confirmarPassword) {
        this.error = 'Las contraseñas no coinciden.';
        return;
      }
      if (this.password.length < 6) {
        this.error = 'La contraseña debe tener al menos 6 caracteres.';
        return;
      }
      this.paso = 2;
      setTimeout(() => this.iniciarMapa(), 300);

    } else if (this.paso === 2) {
      if (!this.zona || !this.direccion) {
        this.error = 'Por favor selecciona tu zona e ingresa tu dirección.';
        return;
      }
      if (!this.latitud || !this.longitud) {
        this.error = 'Por favor haz clic en el mapa para marcar tu domicilio.';
        return;
      }
      this.destruirMapa();
      this.paso = 3;
    }
  }

  pasoAnterior(): void {
    if (this.paso === 3) {
      this.paso = 2;
      this.error = '';
      setTimeout(() => this.iniciarMapa(), 300);
    } else if (this.paso > 1) {
      this.destruirMapa();
      this.paso--;
      this.error = '';
    }
  }

  registrarse(): void {
    this.cargando = true;
    this.error = '';

    // El backend crea el usuario con rol 'usuario'.
    const datos = {
      nombre: this.nombre,
      apellido: this.apellido,
      ci: this.ci,
      telefono: this.telefono || undefined,
      email: this.email,
      password: this.password,
      zona: this.zona,
      direccion: this.direccion,
      latitud: this.latitud ?? undefined,
      longitud: this.longitud ?? undefined,
      codigoInvitacion: this.codigoInvitacion.trim() || undefined,
    };

    this.apiService.registro(datos).subscribe({
      next: () => {
        this.cargando = false;
        this.paso = 4;
        this.cdr.markForCheck();
      },
      error: (err) => {
        const msg = err.error?.message;
        this.error = err.status === 0
          ? 'No se pudo conectar con el servidor.'
          : (Array.isArray(msg) ? msg.join('. ') : (msg || 'No se pudo completar el registro.'));
        this.cargando = false;
        this.cdr.markForCheck();
      }
    });
  }

  irALogin(): void {
    this.router.navigate(['/login']);
  }
}