import { ChangeDetectorRef, Component, AfterViewInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../shared/services/api';
import { WebsocketService } from '../../shared/services/websocket';
import { mensajeError } from '../../shared/mensaje-error';
import {
  validarNombrePropio, validarCI, validarTelefono, validarEmail,
  validarDireccion, validarPassword, fuerzaPassword
} from '../../shared/validaciones';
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
  mostrarPassword = false;

  // Camino rapido: ya tengo un codigo personal (me lo dio el administrador)
  tengoCodigo = false;
  codigoAcceso = '';
  codigoValidado: { nombre: string; email: string; yaActivada: boolean } | null = null;
  passwordCodigo = '';
  confirmarPasswordCodigo = '';
  codigoPersonal = ''; // el codigo propio que se muestra al terminar el registro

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
    private wsService: WebsocketService,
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

  // ---- Validaciones del paso 1 (se muestran bajo cada campo) ----
  intento1 = false;

  get errores1(): Record<string, string> {
    return {
      nombre: validarNombrePropio(this.nombre, 'El nombre'),
      apellido: validarNombrePropio(this.apellido, 'El apellido'),
      ci: validarCI(this.ci),
      telefono: validarTelefono(this.telefono),
      email: validarEmail(this.email),
      password: validarPassword(this.password),
      confirmar: !this.confirmarPassword
        ? 'Confirma tu contraseña.'
        : (this.password !== this.confirmarPassword ? 'Las contraseñas no coinciden.' : ''),
    };
  }

  get fuerza() { return fuerzaPassword(this.password); }
  get fuerzaCodigo() { return fuerzaPassword(this.passwordCodigo); }

  get errorDireccion(): string { return validarDireccion(this.direccion); }

  siguientePaso(): void {
    this.error = '';

    if (this.paso === 1) {
      this.intento1 = true;
      const primero = Object.values(this.errores1).find((m) => m);
      if (primero) {
        this.error = 'Revisa los campos marcados: ' + primero;
        return;
      }
      this.paso = 2;
      setTimeout(() => this.iniciarMapa(), 300);

    } else if (this.paso === 2) {
      if (!this.zona) {
        this.error = 'Por favor selecciona tu zona.';
        return;
      }
      if (this.errorDireccion) {
        this.error = this.errorDireccion;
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
    };

    this.apiService.registro(datos).subscribe({
      next: (res: any) => {
        this.cargando = false;
        this.codigoPersonal = res?.codigoAcceso || '';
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

  cambiarModoCodigo(): void {
    this.error = '';
    this.codigoValidado = null;
    if (this.tengoCodigo) this.destruirMapa();
  }

  validarCodigo(): void {
    if (!this.codigoAcceso.trim()) {
      this.error = 'Escribe tu codigo de acceso.';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.apiService.validarCodigoAcceso(this.codigoAcceso).subscribe({
      next: (r) => {
        this.cargando = false;
        if (r.yaActivada) {
          this.error = 'Esta cuenta ya fue activada. Inicia sesion con tu correo y contrasena.';
        } else {
          this.codigoValidado = r;
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.error = mensajeError(err, 'No se pudo validar el codigo.');
        this.cargando = false;
        this.cdr.markForCheck();
      }
    });
  }

  entrarConCodigo(): void {
    const errPw = validarPassword(this.passwordCodigo);
    if (errPw) {
      this.error = errPw;
      return;
    }
    if (this.passwordCodigo !== this.confirmarPasswordCodigo) {
      this.error = 'Las contrasenas no coinciden.';
      return;
    }
    this.cargando = true;
    this.error = '';
    this.apiService.activarConCodigo(this.codigoAcceso, this.passwordCodigo).subscribe({
      next: () => {
        this.wsService.conectar();
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.error = mensajeError(err, 'No se pudo activar la cuenta.');
        this.cargando = false;
        this.cdr.markForCheck();
      }
    });
  }

  irALogin(): void {
    this.router.navigate(['/login']);
  }
}