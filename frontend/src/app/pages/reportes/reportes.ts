import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';

interface TipoReporte {
  id: string;
  nombre: string;
  color: string;
  descripcion: string;
}

interface ReporteVista {
  tipo: TipoReporte;
  resumen: { etiqueta: string; valor: string | number }[];
  columnas: string[];
  filas: (string | number)[][];
  generado: string;
}

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reportes.html',
  styleUrls: ['./reportes.css']
})
export class Reportes implements OnInit {

  tabActual: 'reportes' | 'auditoria' | 'integridad' = 'reportes';
  busqueda = '';
  periodoInicio = `${new Date().getFullYear()}-01-01`;
  periodoFin = new Date().toISOString().slice(0, 10);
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
        'auditoria': 'auditoria',
        'integridad': 'integridad',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
      if (sub === 'integridad') this.cargarIntegridad();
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

  // Catalogo de reportes: cada tipo tiene su propio color (se usa igual en
  // pantalla, en la vista previa y en el PDF impreso).
  tiposCatalogo: TipoReporte[] = [
    { id: 'tanques', nombre: 'Tanques y niveles', color: '#1e90d6',
      descripcion: 'Tanques registrados, cuantos se crearon en el periodo y su nivel actual.' },
    { id: 'calidad', nombre: 'Calidad del agua', color: '#27ae60',
      descripcion: 'Mediciones de pH, turbidez, cloro y temperatura con su veredicto.' },
    { id: 'usuarios', nombre: 'Usuarios y registros', color: '#f39c12',
      descripcion: 'Nuevos usuarios registrados, por rol, y cuentas pendientes de aprobacion.' },
    { id: 'domicilios', nombre: 'Domicilios e instalaciones', color: '#9b59b6',
      descripcion: 'Domicilios por estado de instalacion y tanque asignado.' },
    { id: 'alertas', nombre: 'Alertas y notificaciones', color: '#e74c3c',
      descripcion: 'Alertas generadas por tipo y categoria, activas y atendidas.' },
    { id: 'fugas', nombre: 'Fugas y reparaciones', color: '#16a085',
      descripcion: 'Fugas reportadas, su gravedad y estado de reparacion.' },
  ];

  vista: ReporteVista | null = null;
  cargandoVista = false;

  /** Datos reales del reporte: los arma el backend (el mismo origen que el PDF y el Excel) */
  async construirReporte(tipoId: string): Promise<ReporteVista> {
    const tipo = this.tiposCatalogo.find(t => t.id === tipoId)!;
    const d: any = await this.apiService.getDatosReporte(tipoId, this.periodoInicio, this.periodoFin);
    return { tipo, resumen: d.resumen, columnas: d.columnas, filas: d.filas, generado: d.generado };
  }

  async verReporte(tipoId: string): Promise<void> {
    this.cargandoVista = true;
    this.avisar('', '');
    try {
      this.vista = await this.construirReporte(tipoId);
    } catch (e: any) {
      this.avisar('', mensajeError(e, 'No se pudo generar el reporte.'));
    } finally {
      this.cargandoVista = false;
    }
  }

  cerrarVista(): void { this.vista = null; }

  descargarVistaCSV(): void {
    if (!this.vista) return;
    const v = this.vista;
    const celda = (x: any) => `"${String(x ?? '').replace(/"/g, '""')}"`;
    const texto = [v.columnas.map(celda).join(','), ...v.filas.map(f => f.map(celda).join(','))].join('\n');
    this.descargarTexto(texto, `reporte-${v.tipo.id}-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv');
  }

  descargarVistaJSON(): void {
    if (!this.vista) return;
    const v = this.vista;
    const objetos = v.filas.map(f => Object.fromEntries(v.columnas.map((c, i) => [c, f[i]])));
    this.descargarTexto(JSON.stringify({ reporte: v.tipo.nombre, generado: v.generado, resumen: v.resumen, datos: objetos }, null, 2),
      `reporte-${v.tipo.id}-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
  }

  /** PDF y Excel los genera el backend, con el estilo de reporte de siempre (caratula y tablas de color) */
  async descargarVistaPDF(): Promise<void> { await this.bajar('pdf'); }
  async descargarVistaExcel(): Promise<void> { await this.bajar('excel'); }

  async bajarTipo(tipoId: string, formato: 'pdf' | 'excel'): Promise<void> { await this.bajar(formato, tipoId); }

  private async bajar(formato: 'pdf' | 'excel', tipoId?: string): Promise<void> {
    const id = tipoId || this.vista?.tipo.id;
    if (!id) return;
    try {
      this.avisar('', '');
      await this.apiService.descargarReporteTipo(id, formato, this.periodoInicio, this.periodoFin);
      this.avisar(`Reporte descargado (${formato === 'pdf' ? 'PDF' : 'Excel'}).`, '');
    } catch (e: any) {
      this.avisar('', e?.message || 'No se pudo generar el reporte.');
    }
  }

  formatosExportar = [
    { id: 'pdf', nombre: 'PDF', descripcion: 'Reporte formateado para impresion' },
    { id: 'excel', nombre: 'Excel', descripcion: 'Datos en hoja de calculo' },
    { id: 'csv', nombre: 'CSV', descripcion: 'Datos separados por comas' },
    { id: 'json', nombre: 'JSON', descripcion: 'Datos estructurados para API' },
  ];

  get tiposReporte() { return this.tiposCatalogo; }

  tipoReporteSeleccionado = 'calidad';
  formatoSeleccionado = 'pdf';

  // ---- Datos sin asociar / huerfanos ----
  integridad: any = null;
  cargandoIntegridad = false;
  limpiando = false;
  errorIntegridad = '';
  exitoIntegridad = '';

  abrirIntegridad(): void {
    this.tabActual = 'integridad';
    this.cargarIntegridad();
  }

  cargarIntegridad(): void {
    this.cargandoIntegridad = true;
    this.errorIntegridad = '';
    this.apiService.getReporteIntegridad().subscribe({
      next: (r) => { this.integridad = r; this.cargandoIntegridad = false; },
      error: (err) => {
        this.errorIntegridad = mensajeError(err, 'No se pudo generar el reporte.');
        this.cargandoIntegridad = false;
      }
    });
  }

  limpiarIntegridad(): void {
    if (!confirm('Se borrarán las mediciones, lecturas y avisos que ya no tienen tanque o usuario, y se desvincularán los dispositivos y domicilios afectados. ¿Continuar?')) return;
    this.limpiando = true;
    this.errorIntegridad = '';
    this.apiService.limpiarIntegridad().subscribe({
      next: (r) => {
        const e = r.eliminadas, d = r.desvinculados;
        this.exitoIntegridad = `Limpieza hecha: ${e.mediciones} mediciones, ${e.lecturas} lecturas, ${e.avisos} avisos y ${e.preferencias} preferencias eliminados; ${d.dispositivos} dispositivos y ${d.domicilios} domicilios desvinculados.`;
        this.limpiando = false;
        this.cargarIntegridad();
      },
      error: (err) => {
        this.errorIntegridad = mensajeError(err, 'No se pudo limpiar.');
        this.limpiando = false;
      }
    });
  }

  errorReporte = '';
  exitoReporte = '';

  private avisar(exito: string, error: string): void {
    this.exitoReporte = exito;
    this.errorReporte = error;
    if (exito) setTimeout(() => (this.exitoReporte = ''), 5000);
  }

  private descargarTexto(contenido: string, nombre: string, mime: string): void {
    const blob = new Blob(['\ufeff' + contenido], { type: mime + ';charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = nombre;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  private aCSV(filas: any[]): string {
    if (!filas.length) return '';
    const cols = Object.keys(filas[0]).filter(c => typeof filas[0][c] !== 'object' || filas[0][c] === null);
    const celda = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    return [cols.join(','), ...filas.map(f => cols.map(c => celda(f[c])).join(','))].join('\n');
  }

  async generarReporte(): Promise<void> {
    if (this.periodoInicio && this.periodoFin && this.periodoInicio > this.periodoFin) {
      this.avisar('', 'La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }
    this.generando = true;
    this.avisar('', '');
    const tipo = this.tipoReporteSeleccionado;
    const formato = this.formatoSeleccionado;
    try {
      if (formato === 'pdf' || formato === 'excel') {
        await this.bajar(formato, tipo);
        return;
      }
      this.vista = await this.construirReporte(tipo);
      if (formato === 'csv') this.descargarVistaCSV();
      else this.descargarVistaJSON();
      this.avisar(`Reporte "${this.vista.tipo.nombre}" generado (${formato.toUpperCase()}).`, '');
    } catch (e: any) {
      this.avisar('', mensajeError(e, 'No se pudo generar el reporte.'));
    } finally {
      this.generando = false;
    }
  }

  private async descargar(accion: Promise<void>): Promise<void> {
    try {
      this.avisar('', '');
      await accion;
    } catch (e: any) {
      this.avisar('', e?.message || 'No se pudo descargar el archivo.');
    }
  }

  descargarPDF(): void { this.descargar(this.apiService.descargarPDFGeneral()); }
  descargarExcel(): void { this.descargar(this.apiService.descargarExcelGeneral()); }
  descargarPDFCalidad(): void { this.descargar(this.apiService.descargarPDFCalidad()); }
  descargarExcelAlertas(): void { this.descargar(this.apiService.descargarExcelAlertas()); }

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

}