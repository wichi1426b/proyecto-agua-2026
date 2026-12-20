import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

@Component({
  selector: 'app-prediccion',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './prediccion.html',
  styleUrls: ['./prediccion.css']
})
export class Prediccion implements OnInit {

  tabActual: 'desabasto' | 'tendencias' | 'riesgo' | 'comportamiento' = 'desabasto';
  zonaSeleccionada = 'todas';
  cargando = false;

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];
  meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

  predicciones: any[] = [];
  tendencias: any[] = [];
  zonasRiesgo: any[] = [];
  comportamiento: any = {
    datos: [],
    maxValor: 100,
    minValor: 0,
    tendencia: 0,
    totalLecturas: 0,
  };
  resumen: any = {
    nivelPromedio: 0,
    tanquesCriticos: 0,
    alertasActivas: 0,
    zonasCriticas: 0,
    diasMinimoDesabasto: 0,
    totalTanques: 0,
  };

  constructor(
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'desabasto': 'desabasto',
        'consumo': 'tendencias',
        'riesgo': 'riesgo',
        'comportamiento': 'comportamiento',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;

    this.apiService.getResumenPrediccion().subscribe({
      next: (res) => {
        this.resumen = res;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getPrediccionDesabasto().subscribe({
      next: (data) => {
        this.predicciones = data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });

    this.apiService.getPrediccionTendencias().subscribe({
      next: (data) => {
        this.tendencias = data;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getPrediccionRiesgo().subscribe({
      next: (data) => {
        this.zonasRiesgo = data;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getComportamientoHidrico().subscribe({
      next: (data) => {
        this.comportamiento = data;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  get prediccionesCriticas(): any[] {
    return this.predicciones.filter(
      p => p.riesgo === 'critico' || p.riesgo === 'alto'
    );
  }

  get tendenciasFiltradas(): any[] {
    if (this.zonaSeleccionada === 'todas') return this.tendencias;
    return this.tendencias.filter(t => t.zona === this.zonaSeleccionada);
  }

  get maxTendencia(): number {
    const todos = this.tendencias.flatMap(t => t.datos || []);
    return todos.length > 0 ? Math.max(...todos) : 100;
  }

  get maxConsumo(): number {
    const datos = this.comportamiento.datos || [];
    if (datos.length === 0) return 100;
    return Math.max(...datos.map((d: any) => d.valor));
  }

  getBarraAltura(valor: number, max: number): number {
    return max > 0 ? (valor / max) * 100 : 0;
  }

  getRiesgoColor(riesgo: string): string {
    const colores: Record<string, string> = {
      bajo: '#27ae60',
      medio: '#f39c12',
      alto: '#e67e22',
      critico: '#e74c3c',
    };
    return colores[riesgo] || '#94b5cc';
  }

  getRiesgoLabel(riesgo: string): string {
    const labels: Record<string, string> = {
      bajo: 'Riesgo bajo',
      medio: 'Riesgo medio',
      alto: 'Riesgo alto',
      critico: 'Riesgo critico',
    };
    return labels[riesgo] || riesgo;
  }

  getTendenciaColor(tendencia: string): string {
    const colores: Record<string, string> = {
      subiendo: '#e74c3c',
      bajando: '#27ae60',
      estable: '#1e90d6',
    };
    return colores[tendencia] || '#94b5cc';
  }

  getTendenciaIcono(tendencia: string): string {
    const iconos: Record<string, string> = {
      subiendo: '↑',
      bajando: '↓',
      estable: '→',
    };
    return iconos[tendencia] || '→';
  }

  getPrioridadColor(prioridad: string): string {
    const colores: Record<string, string> = {
      alta: '#e74c3c',
      media: '#f39c12',
      baja: '#27ae60',
    };
    return colores[prioridad] || '#94b5cc';
  }

  getNivelColor(nivel: number): string {
    if (nivel >= 50) return '#27ae60';
    if (nivel >= 25) return '#f39c12';
    return '#e74c3c';
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      activa: '#27ae60',
      alerta: '#f39c12',
      critica: '#e74c3c',
      optimo: '#27ae60',
      minimo: '#f39c12',
      critico: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getConsumoColor(valor: number): string {
    const max = this.maxConsumo;
    if (max === 0) return '#1e90d6';
    const pct = (valor / max) * 100;
    if (pct >= 80) return '#e74c3c';
    if (pct >= 60) return '#f39c12';
    return '#1e90d6';
  }
}
