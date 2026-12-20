import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface ReporteItem {
  id: number;
  titulo: string;
  descripcion: string;
  tipo: 'calidad' | 'continuidad' | 'consumo' | 'incidentes' | 'normativa';
  periodo: string;
  generado: string;
  generadoPor: string;
  estado: 'disponible' | 'generando' | 'error';
  tamanio: string;
}

interface IndicadorISO {
  codigo: string;
  nombre: string;
  valor: number;
  unidad: string;
  meta: number;
  cumple: boolean;
  norma: string;
  descripcion: string;
}

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reportes.html',
  styleUrls: ['./reportes.css']
})
export class Reportes implements OnInit {

  tabActual: 'reportes' | 'indicadores' | 'auditoria' | 'exportar' = 'reportes';
  filtroTipo: 'todos' | 'calidad' | 'continuidad' | 'consumo' | 'incidentes' | 'normativa' = 'todos';
  busqueda = '';
  periodoInicio = '2024-01-01';
  periodoFin = '2024-12-31';
  generando = false;
  cargandoAuditoria = false;

  resumenAuditoria: any = {
    totalRegistros: 0,
    accionesHoy: 0,
    loginsFallidos: 0,
    usuariosUnicos: 0,
    accionesPorModulo: {},
  };

  auditoria: any[] = [];

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'calidad': 'reportes',
        'continuidad': 'reportes',
        'iso24510': 'indicadores',
        'exportar': 'exportar',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarAuditoria();
  }

  cargarAuditoria(): void {
    this.cargandoAuditoria = true;

    this.apiService.getResumenAuditoria().subscribe({
      next: (res) => { this.resumenAuditoria = res; },
      error: () => {}
    });

    this.apiService.getAuditoria(100).subscribe({
      next: (data) => {
        this.auditoria = data.map(a => ({
          ...a,
          fecha: new Date(a.fechaAccion).toLocaleDateString('es'),
          hora: new Date(a.fechaAccion).toLocaleTimeString('es'),
        }));
        this.cargandoAuditoria = false;
      },
      error: () => { this.cargandoAuditoria = false; }
    });
  }

  reportes: ReporteItem[] = [
    {
      id: 1,
      titulo: 'Reporte de Calidad del Agua — 2024',
      descripcion: 'Analisis de pH, turbidez y cloro por zona y tanque — DS 24176',
      tipo: 'calidad',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Sistema automatico',
      estado: 'disponible',
      tamanio: '2.4 MB'
    },
    {
      id: 2,
      titulo: 'Continuidad del Suministro — 2024',
      descripcion: 'Registro de interrupciones, duracion y zonas afectadas — Ley 2066',
      tipo: 'continuidad',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Admin Sistema',
      estado: 'disponible',
      tamanio: '1.8 MB'
    },
    {
      id: 3,
      titulo: 'Consumo por Zonas — 2024',
      descripcion: 'Analisis de consumo hidrico por zona — Ley 300 Bolivia',
      tipo: 'consumo',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Sistema automatico',
      estado: 'disponible',
      tamanio: '3.1 MB'
    },
    {
      id: 4,
      titulo: 'Registro de Incidentes — 2024',
      descripcion: 'Fugas detectadas, alertas criticas y tiempos de respuesta',
      tipo: 'incidentes',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Sistema automatico',
      estado: 'disponible',
      tamanio: '1.2 MB'
    },
    {
      id: 5,
      titulo: 'Cumplimiento Normativo — DS 24176',
      descripcion: 'Verificacion de parametros de calidad segun normativa boliviana',
      tipo: 'normativa',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Admin Sistema',
      estado: 'disponible',
      tamanio: '4.2 MB'
    },
    {
      id: 6,
      titulo: 'Indicadores ISO 24510 — 2024',
      descripcion: 'Evaluacion de calidad del servicio segun ISO 24510:2007',
      tipo: 'normativa',
      periodo: '2024',
      generado: new Date().toLocaleDateString('es'),
      generadoPor: 'Sistema automatico',
      estado: 'disponible',
      tamanio: '2.8 MB'
    },
  ];

  indicadoresISO: IndicadorISO[] = [
    {
      codigo: 'ISO-24510-C1',
      nombre: 'Continuidad del suministro',
      valor: 94.2, unidad: '%', meta: 95, cumple: false,
      norma: 'ISO 24510 / Ley 2066',
      descripcion: 'Porcentaje de horas con suministro activo sobre el total del periodo'
    },
    {
      codigo: 'ISO-24510-C2',
      nombre: 'Presion de servicio adecuada',
      valor: 87.5, unidad: '%', meta: 85, cumple: true,
      norma: 'ISO 24510',
      descripcion: 'Porcentaje de puntos de la red con presion dentro del rango optimo'
    },
    {
      codigo: 'ISO-24510-C3',
      nombre: 'Cobertura de red',
      valor: 76.4, unidad: '%', meta: 80, cumple: false,
      norma: 'ISO 24510 / Ley 2066',
      descripcion: 'Porcentaje de domicilios con acceso al servicio de agua potable'
    },
    {
      codigo: 'ISO-24510-C4',
      nombre: 'Tiempo de respuesta ante incidentes',
      valor: 2.8, unidad: 'horas', meta: 4, cumple: true,
      norma: 'ISO 24510',
      descripcion: 'Tiempo promedio desde deteccion hasta atencion de incidentes'
    },
    {
      codigo: 'DS24176-PH',
      nombre: 'pH dentro del rango',
      valor: 78.6, unidad: '%', meta: 100, cumple: false,
      norma: 'DS 24176',
      descripcion: 'Porcentaje de mediciones de pH dentro del rango 6.5-8.5'
    },
    {
      codigo: 'DS24176-TRB',
      nombre: 'Turbidez dentro del rango',
      valor: 91.4, unidad: '%', meta: 95, cumple: false,
      norma: 'DS 24176',
      descripcion: 'Porcentaje de mediciones de turbidez menor a 5 NTU'
    },
    {
      codigo: 'LEY300-CON',
      nombre: 'Uso sostenible del agua',
      valor: 88.2, unidad: '%', meta: 90, cumple: false,
      norma: 'Ley 300',
      descripcion: 'Porcentaje de zonas con consumo dentro del limite sostenible'
    },
    {
      codigo: 'ISO24512-NVL',
      nombre: 'Nivel promedio de reservorios',
      valor: 44, unidad: '%', meta: 60, cumple: false,
      norma: 'ISO 24512',
      descripcion: 'Nivel promedio de agua en todos los tanques de la red'
    },
  ];

  formatosExportar = [
    { id: 'pdf', nombre: 'PDF', descripcion: 'Reporte formateado para impresion' },
    { id: 'excel', nombre: 'Excel', descripcion: 'Datos en hoja de calculo' },
    { id: 'csv', nombre: 'CSV', descripcion: 'Datos separados por comas' },
    { id: 'json', nombre: 'JSON', descripcion: 'Datos estructurados para API' },
  ];

  tiposReporte = [
    { id: 'calidad', nombre: 'Calidad del Agua' },
    { id: 'continuidad', nombre: 'Continuidad del Suministro' },
    { id: 'consumo', nombre: 'Consumo por Zonas' },
    { id: 'incidentes', nombre: 'Registro de Incidentes' },
    { id: 'normativa', nombre: 'Cumplimiento Normativo' },
    { id: 'auditoria', nombre: 'Auditoria del Sistema' },
  ];

  tipoReporteSeleccionado = 'calidad';
  formatoSeleccionado = 'pdf';

  get reportesFiltrados(): ReporteItem[] {
    return this.reportes.filter(r => {
      const coincideTipo = this.filtroTipo === 'todos' || r.tipo === this.filtroTipo;
      const coincideBusqueda = !this.busqueda ||
        r.titulo.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        r.descripcion.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideTipo && coincideBusqueda;
    });
  }

  get indicadoresCumplidos(): number {
    return this.indicadoresISO.filter(i => i.cumple).length;
  }

  get indicadoresTotal(): number {
    return this.indicadoresISO.length;
  }

  get porcentajeCumplimiento(): number {
    return Math.round((this.indicadoresCumplidos / this.indicadoresTotal) * 100);
  }

  generarReporte(): void {
    this.generando = true;
    setTimeout(() => {
      const nuevo: ReporteItem = {
        id: this.reportes.length + 1,
        titulo: `Reporte de ${this.tiposReporte.find(
          t => t.id === this.tipoReporteSeleccionado)?.nombre} — Generado`,
        descripcion: `Periodo: ${this.periodoInicio} al ${this.periodoFin}`,
        tipo: this.tipoReporteSeleccionado as any,
        periodo: `${this.periodoInicio} — ${this.periodoFin}`,
        generado: new Date().toLocaleDateString('es'),
        generadoPor: 'Administrador',
        estado: 'disponible',
        tamanio: '1.5 MB'
      };
      this.reportes.unshift(nuevo);
      this.generando = false;
      this.tabActual = 'reportes';
    }, 1500);
  }

  descargarReporte(reporte: ReporteItem): void {
    switch (reporte.tipo) {
      case 'calidad':
        this.apiService.descargarPDFCalidad();
        break;
      case 'incidentes':
        this.apiService.descargarExcelAlertas();
        break;
      default:
        this.apiService.descargarPDFGeneral();
    }
  }

  descargarPDF(): void { this.apiService.descargarPDFGeneral(); }
  descargarExcel(): void { this.apiService.descargarExcelGeneral(); }
  descargarPDFCalidad(): void { this.apiService.descargarPDFCalidad(); }
  descargarExcelAlertas(): void { this.apiService.descargarExcelAlertas(); }

  getTipoColor(tipo: string): string {
    const colores: Record<string, string> = {
      calidad: '#27ae60',
      continuidad: '#1e90d6',
      consumo: '#f39c12',
      incidentes: '#e74c3c',
      normativa: '#9b59b6',
    };
    return colores[tipo] || '#94b5cc';
  }

  getTipoLabel(tipo: string): string {
    const labels: Record<string, string> = {
      calidad: 'Calidad',
      continuidad: 'Continuidad',
      consumo: 'Consumo',
      incidentes: 'Incidentes',
      normativa: 'Normativa',
    };
    return labels[tipo] || tipo;
  }

  getRolColor(rol: string): string {
    const colores: Record<string, string> = {
      'administrador': '#1e90d6',
      'Administrador': '#1e90d6',
      'operador': '#f39c12',
      'Operador': '#f39c12',
      'usuario': '#27ae60',
      'Usuario Final': '#27ae60',
      'sistema': '#9b59b6',
      'Sistema': '#9b59b6',
    };
    return colores[rol] || '#94b5cc';
  }

  getAccionColor(accion: string): string {
    const colores: Record<string, string> = {
      login: '#27ae60',
      logout: '#7f8c8d',
      crear: '#1e90d6',
      actualizar: '#f39c12',
      eliminar: '#e74c3c',
      atender_alerta: '#9b59b6',
      generar_reporte: '#1e90d6',
      simular_lectura: '#f39c12',
      configurar: '#9b59b6',
      ver: '#4a7fa8',
    };
    return colores[accion] || '#94b5cc';
  }

  getIndicadorBarra(valor: number, meta: number): number {
    return Math.min((valor / meta) * 100, 100);
  }
}