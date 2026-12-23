import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { WebsocketService } from '../../shared/services/websocket';

interface Alerta {
  id: number;
  tipo: 'critico' | 'warning' | 'info';
  categoria: 'nivel' | 'ph' | 'suministro' | 'consumo' | 'dispositivo' | 'solicitud' | 'fuga';
  mensaje: string;
  detalle: string;
  zona: string;
  tanque: string;
  fecha: string;
  hora: string;
  atendida: boolean;
  atendidaPor?: string;
}

interface Umbral {
  id: number;
  nombre: string;
  parametro: string;
  valorMinimo: number;
  valorMaximo: number;
  unidad: string;
  activo: boolean;
}

@Component({
  selector: 'app-alertas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './alertas.html',
  styleUrls: ['./alertas.css']
})
export class Alertas implements OnInit, OnDestroy {

  tabActual: 'activas' | 'historial' | 'umbrales' = 'activas';
  filtroTipo: 'todos' | 'critico' | 'warning' | 'info' = 'todos';
  filtroCategoria: 'todos' | 'nivel' | 'ph' | 'suministro' | 'consumo' | 'dispositivo' | 'solicitud' | 'fuga' = 'todos';
  busqueda = '';
  mostrarModalUmbral = false;
  umbralEdicion: Partial<Umbral> = {};
  modoEdicionUmbral = false;
  cargando = false;
  private suscripciones: Subscription[] = [];

  alertas: Alerta[] = [];

  umbrales: Umbral[] = [
    {
      id: 1, nombre: 'Nivel minimo de tanque',
      parametro: 'nivel_minimo', valorMinimo: 0, valorMaximo: 25,
      unidad: '%', activo: true
    },
    {
      id: 2, nombre: 'Nivel optimo de tanque',
      parametro: 'nivel_optimo', valorMinimo: 50, valorMaximo: 100,
      unidad: '%', activo: true
    },
    {
      id: 3, nombre: 'pH minimo permitido',
      parametro: 'ph_minimo', valorMinimo: 0, valorMaximo: 6.5,
      unidad: 'pH', activo: true
    },
    {
      id: 4, nombre: 'pH maximo permitido',
      parametro: 'ph_maximo', valorMinimo: 8.5, valorMaximo: 14,
      unidad: 'pH', activo: true
    },
    {
      id: 5, nombre: 'Tiempo maximo sin suministro',
      parametro: 'tiempo_sin_suministro', valorMinimo: 0, valorMaximo: 120,
      unidad: 'min', activo: true
    },
  ];

  constructor(
    private apiService: ApiService,
    private wsService: WebsocketService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'activas': 'activas',
        'historial': 'historial',
        'umbrales': 'umbrales',
        'externas': 'umbrales',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarAlertas();
    this.escucharWebSocket();
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach(s => s.unsubscribe());
  }

  cargarAlertas(): void {
    this.cargando = true;
    this.apiService.getAlertas().subscribe({
      next: (alertas) => {
        this.alertas = alertas.map(a => ({
          id: a.id,
          tipo: a.tipo,
          categoria: a.categoria,
          mensaje: a.mensaje,
          detalle: a.detalle || '',
          zona: a.zona,
          tanque: a.tanque,
          fecha: new Date(a.fechaCreacion).toLocaleDateString('es'),
          hora: new Date(a.fechaCreacion).toLocaleTimeString('es'),
          atendida: a.estado === 'atendida',
          atendidaPor: a.atendidaPor,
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

  escucharWebSocket(): void {
    this.suscripciones.push(
      this.wsService.alertaNueva$.subscribe(alerta => {
        this.alertas.unshift({
          id: alerta.id,
          tipo: alerta.tipo as any,
          categoria: alerta.categoria as any,
          mensaje: alerta.mensaje,
          detalle: '',
          zona: alerta.zona,
          tanque: alerta.tanque || '',
          fecha: new Date().toLocaleDateString('es'),
          hora: new Date().toLocaleTimeString('es'),
          atendida: false,
        });
        this.cdr.detectChanges();
      })
    );
  }

  get alertasActivas(): Alerta[] {
    return this.alertasFiltradas.filter(a => !a.atendida);
  }

  get alertasHistorial(): Alerta[] {
    return this.alertasFiltradas.filter(a => a.atendida);
  }

  get alertasFiltradas(): Alerta[] {
    return this.alertas.filter(a => {
      const coincideTipo = this.filtroTipo === 'todos' || a.tipo === this.filtroTipo;
      const coincideCategoria = this.filtroCategoria === 'todos' ||
        a.categoria === this.filtroCategoria;
      const coincideBusqueda = !this.busqueda ||
        a.mensaje.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        a.zona.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideTipo && coincideCategoria && coincideBusqueda;
    });
  }

  get totalCriticas(): number {
    return this.alertas.filter(a => a.tipo === 'critico' && !a.atendida).length;
  }

  get totalWarning(): number {
    return this.alertas.filter(a => a.tipo === 'warning' && !a.atendida).length;
  }

  get totalInfo(): number {
    return this.alertas.filter(a => a.tipo === 'info' && !a.atendida).length;
  }

  get totalAtendidas(): number {
    return this.alertas.filter(a => a.atendida).length;
  }

  // Atender: se elige entre solo marcarla o enviar personal y avisar a los clientes
  alertaAtender: Alerta | null = null;
  accionAtender: 'revisada' | 'enviar_personal' = 'enviar_personal';
  diasAtender = 3;
  atendiendo = false;
  resultadoAtender = '';

  atenderAlerta(alerta: Alerta): void {
    this.alertaAtender = alerta;
    this.accionAtender = 'enviar_personal';
    this.diasAtender = 3;
    this.resultadoAtender = '';
  }

  cerrarAtender(): void {
    this.alertaAtender = null;
    this.resultadoAtender = '';
  }

  confirmarAtender(): void {
    const alerta = this.alertaAtender;
    if (!alerta) return;
    const dias = Math.round(Number(this.diasAtender));
    if (this.accionAtender === 'enviar_personal' && !(dias >= 1 && dias <= 30)) {
      this.resultadoAtender = 'Los dias deben estar entre 1 y 30.';
      return;
    }
    this.atendiendo = true;
    const cuerpo = this.accionAtender === 'enviar_personal'
      ? { accion: this.accionAtender, dias } : { accion: this.accionAtender };
    this.apiService.atenderAlerta(alerta.id, cuerpo).subscribe({
      next: (r: any) => {
        this.atendiendo = false;
        this.alertaAtender = null;
        this.cargarAlertas();
        if (typeof r?.clientesAvisados === 'number') {
          this.avisoAtender = r.clientesAvisados > 0
            ? `Alerta atendida. Se aviso por correo a ${r.clientesAvisados} cliente(s).`
            : 'Alerta atendida. No hay clientes con correo activo asociados a este tanque.';
        } else {
          this.avisoAtender = 'Alerta marcada como atendida.';
        }
        setTimeout(() => { this.avisoAtender = ''; this.cdr.detectChanges(); }, 6000);
        this.cdr.detectChanges();
      },
      error: () => {
        this.atendiendo = false;
        this.resultadoAtender = 'No se pudo atender la alerta. Intenta de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }
  avisoAtender = '';

  get esAdmin(): boolean {
    return localStorage.getItem('rol') === 'administrador';
  }

  limpiar(modo: 'atendidas' | 'todas'): void {
    const texto = modo === 'todas'
      ? 'Se borraran TODAS las alertas (activas e historial). Esta accion no se puede deshacer. ¿Continuar?'
      : 'Se borraran las alertas ya atendidas. ¿Continuar?';
    if (!confirm(texto)) return;
    this.apiService.limpiarAlertas(modo).subscribe({
      next: () => this.cargarAlertas(),
      error: () => {}
    });
  }

  atenderTodas(): void {
    this.apiService.atenderTodasAlertas().subscribe({
      next: () => {
        this.alertas
          .filter(a => !a.atendida)
          .forEach(a => {
            a.atendida = true;
            a.atendidaPor = 'Administrador';
          });
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  abrirModalUmbral(umbral?: Umbral): void {
    if (umbral) {
      this.modoEdicionUmbral = true;
      this.umbralEdicion = { ...umbral };
    } else {
      this.modoEdicionUmbral = false;
      this.umbralEdicion = { activo: true, unidad: '%' };
    }
    this.mostrarModalUmbral = true;
    this.cdr.detectChanges();
  }

  guardarUmbral(): void {
    if (!this.umbralEdicion.nombre) return;
    if (this.modoEdicionUmbral) {
      const idx = this.umbrales.findIndex(u => u.id === this.umbralEdicion.id);
      if (idx !== -1) this.umbrales[idx] = { ...this.umbralEdicion } as Umbral;
    } else {
      const nuevo: Umbral = {
        ...this.umbralEdicion,
        id: this.umbrales.length + 1,
      } as Umbral;
      this.umbrales.push(nuevo);
    }
    this.mostrarModalUmbral = false;
    this.umbralEdicion = {};
    this.cdr.detectChanges();
  }

  toggleUmbral(umbral: Umbral): void {
    umbral.activo = !umbral.activo;
    this.cdr.detectChanges();
  }

  cerrarModal(): void {
    this.mostrarModalUmbral = false;
    this.umbralEdicion = {};
    this.cdr.detectChanges();
  }

  getTipoColor(tipo: string): string {
    const colores: Record<string, string> = {
      critico: '#e74c3c',
      warning: '#f39c12',
      info: '#1e90d6',
    };
    return colores[tipo] || '#94b5cc';
  }

  getTipoLabel(tipo: string): string {
    const labels: Record<string, string> = {
      critico: 'Critico',
      warning: 'Advertencia',
      info: 'Informacion',
    };
    return labels[tipo] || tipo;
  }

  getCategoriaLabel(categoria: string): string {
    const labels: Record<string, string> = {
      nivel: 'Nivel',
      ph: 'pH',
      suministro: 'Suministro',
      consumo: 'Consumo',
      dispositivo: 'Dispositivo IoT',
      solicitud: 'Solicitud de cliente',
      fuga: 'Fuga reportada',
    };
    return labels[categoria] || categoria;
  }

  getCategoriaColor(categoria: string): string {
    const colores: Record<string, string> = {
      nivel: '#1e90d6',
      ph: '#27ae60',
      suministro: '#9b59b6',
      consumo: '#f39c12',
      dispositivo: '#e74c3c',
      solicitud: '#16a085',
      fuga: '#c0392b',
    };
    return colores[categoria] || '#94b5cc';
  }
}
