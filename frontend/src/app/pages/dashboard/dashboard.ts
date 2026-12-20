import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { ApiService } from '../../shared/services/api';
import { WebsocketService } from '../../shared/services/websocket';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class Dashboard implements OnInit, OnDestroy {

  fechaActual = new Date();
  cargando = false;
  arduinoActivo = false;
  ultimaActualizacion = '';
  private suscripciones: Subscription[] = [];

  tarjetas = [
    { titulo: 'Tanques Activos', valor: 0, unidad: 'de 0', estado: 'normal', icono: 'tanque', tendencia: 'Cargando...' },
    { titulo: 'Nivel Promedio', valor: 0, unidad: '%', estado: 'normal', icono: 'nivel', tendencia: 'Cargando...' },
    { titulo: 'Alertas Activas', valor: 0, unidad: 'alertas', estado: 'normal', icono: 'alerta', tendencia: 'Cargando...' },
    { titulo: 'Domicilios', valor: 0, unidad: 'registrados', estado: 'normal', icono: 'domicilio', tendencia: 'Cargando...' },
    { titulo: 'Zonas', valor: 0, unidad: 'zonas', estado: 'normal', icono: 'cobertura', tendencia: 'Cargando...' },
    { titulo: 'pH Promedio', valor: 0, unidad: 'pH', estado: 'normal', icono: 'ph', tendencia: 'Cargando...' },
  ];

  alertas: any[] = [];
  tanques: any[] = [];
  zonas: any[] = [];

  consumoSemanal = [
    { dia: 'Lun', valor: 68 },
    { dia: 'Mar', valor: 74 },
    { dia: 'Mie', valor: 61 },
    { dia: 'Jue', valor: 82 },
    { dia: 'Vie', valor: 79 },
    { dia: 'Sab', valor: 55 },
    { dia: 'Dom', valor: 48 },
  ];

  maxConsumo = Math.max(...this.consumoSemanal.map(d => d.valor));

  constructor(
    private apiService: ApiService,
    private wsService: WebsocketService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargarDatos();
    this.escucharWebSocket();

    // Recargar datos cada 30 segundos
    const intervalo = setInterval(() => {
      this.cargarDatos();
    }, 30000);

    this.suscripciones.push({
      unsubscribe: () => clearInterval(intervalo)
    } as any);
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach(s => s.unsubscribe());
  }

  cargarDatos(): void {
    this.cargando = true;

    // Cargar resumen de tanques
    this.apiService.getResumenTanques().subscribe({
      next: (res) => {
        this.tarjetas[0].valor = res.activos;
        this.tarjetas[0].unidad = `de ${res.total}`;
        this.tarjetas[1].valor = res.nivelPromedio;
        this.tarjetas[1].tendencia = res.criticos > 0
          ? `${res.criticos} criticos` : 'Optimo';
        this.tarjetas[1].estado = res.nivelPromedio < 25
          ? 'critico' : res.nivelPromedio < 50
          ? 'minimo' : 'normal';
        this.cargando = false;
        this.ultimaActualizacion = new Date().toLocaleTimeString('es');
        this.cdr.detectChanges();
      },
      error: () => { this.cargando = false; }
    });

    // Cargar tanques
    this.apiService.getTanques().subscribe({
      next: (tanques) => {
        this.tanques = tanques.slice(0, 6).map(t => ({
          nombre: t.nombre,
          zona: t.zona,
          nivel: t.nivelActual,
          estado: t.estado,
          ph: t.ph || 0,
        }));

        // Calcular pH promedio real
        const tanquesConPH = tanques.filter(t => t.ph && t.ph > 0);
        if (tanquesConPH.length > 0) {
          const phPromedio = parseFloat(
            (tanquesConPH.reduce(
              (acc: number, t: any) => acc + t.ph, 0
            ) / tanquesConPH.length).toFixed(1)
          );
          this.tarjetas[5].valor = phPromedio;
          this.tarjetas[5].estado = phPromedio >= 6.5 && phPromedio <= 8.5
            ? 'normal' : 'critico';
          this.tarjetas[5].tendencia = phPromedio >= 6.5 && phPromedio <= 8.5
            ? 'DS 24176 OK' : 'Fuera de rango DS 24176';
        }

        this.cdr.detectChanges();
      },
      error: () => {}
    });

    // Cargar alertas activas
    this.apiService.getAlertasActivas().subscribe({
      next: (alertas) => {
        this.alertas = alertas.slice(0, 5).map((a: any) => ({
          tipo: a.tipo,
          mensaje: a.mensaje,
          zona: a.zona,
          hora: new Date(a.fechaCreacion).toLocaleTimeString('es'),
        }));
        this.tarjetas[2].valor = alertas.length;
        this.tarjetas[2].estado = alertas.length > 0 ? 'warning' : 'normal';
        this.tarjetas[2].tendencia = alertas.filter(
          (a: any) => a.tipo === 'critico'
        ).length + ' criticas';
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    // Cargar domicilios
    this.apiService.getResumenDomicilios().subscribe({
      next: (res) => {
        this.tarjetas[3].valor = res.total;
        this.tarjetas[3].tendencia = `${res.pendientes} pendientes`;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    // Cargar zonas
    this.apiService.getZonas().subscribe({
      next: (zonas) => {
        this.zonas = zonas.map((z: any) => ({
          nombre: z.nombre,
          domicilios: z.totalDomicilios,
          cobertura: z.cobertura,
          estado: z.estado,
        }));
        this.tarjetas[4].valor = zonas.length;
        this.tarjetas[4].tendencia = `${zonas.filter(
          (z: any) => z.estado === 'activa'
        ).length} activas`;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    // Cargar calidad para pH promedio
    this.apiService.getResumenCalidad().subscribe({
      next: (res: any) => {
        if (res.phPromedio) {
          this.tarjetas[5].valor = res.phPromedio;
          this.tarjetas[5].estado = res.phPromedio >= 6.5 &&
            res.phPromedio <= 8.5 ? 'normal' : 'critico';
          this.tarjetas[5].tendencia = res.cumplimientoDS24176
            ? `${res.cumplimientoDS24176}% DS 24176` : 'Sin datos';
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  escucharWebSocket(): void {
    // Actualizar cuando llega lectura de nivel del Arduino
    this.suscripciones.push(
      this.wsService.lecturaNivel$.subscribe(lectura => {
        // Marcar Arduino como activo
        this.arduinoActivo = true;
        this.ultimaActualizacion = new Date().toLocaleTimeString('es');

        // Actualizar nivel del tanque afectado
        const tanque = this.tanques.find(
          t => t.nombre === lectura.tanqueNombre
        );
        if (tanque) {
          tanque.nivel = lectura.nivel;
          tanque.estado = lectura.estado;
        }

        // Recalcular nivel promedio
        if (this.tanques.length > 0) {
          const promedio = Math.round(
            this.tanques.reduce(
              (acc, t) => acc + t.nivel, 0
            ) / this.tanques.length
          );
          this.tarjetas[1].valor = promedio;
          this.tarjetas[1].estado = promedio < 25
            ? 'critico' : promedio < 50 ? 'minimo' : 'normal';
        }

        this.cdr.detectChanges();
      })
    );

    // Actualizar alertas cuando llega una nueva
    this.suscripciones.push(
      this.wsService.alertaNueva$.subscribe(alerta => {
        this.alertas.unshift({
          tipo: alerta.tipo,
          mensaje: alerta.mensaje,
          zona: alerta.zona,
          hora: new Date().toLocaleTimeString('es'),
        });
        if (this.alertas.length > 5) this.alertas.pop();
        this.tarjetas[2].valor++;
        this.tarjetas[2].estado = 'warning';
        this.cdr.detectChanges();
      })
    );

    // Recargar datos completos cuando dashboard_update llega
    this.suscripciones.push(
      this.wsService.dashboardUpdate$.subscribe(() => {
        this.cargarDatos();
      })
    );
  }

  getBarHeight(valor: number): number {
    return (valor / this.maxConsumo) * 100;
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      optimo: '#27ae60',
      normal: '#27ae60',
      minimo: '#f39c12',
      warning: '#f39c12',
      critico: '#e74c3c',
      alerta: '#f39c12',
      activa: '#27ae60',
      critica: '#e74c3c',
      info: '#1e90d6'
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      optimo: 'Optimo',
      normal: 'Normal',
      minimo: 'Minimo',
      warning: 'Advertencia',
      critico: 'Critico',
      alerta: 'Alerta',
      activa: 'Activa',
      critica: 'Critica',
      info: 'Info'
    };
    return labels[estado] || estado;
  }
}