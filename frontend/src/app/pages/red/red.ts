import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';

@Component({
  selector: 'app-red',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './red.html',
  styleUrls: ['./red.css']
})
export class Red implements OnInit {

  tabActual: 'resumen' | 'sectores' | 'fugas' | 'nuevo-sector' | 'nueva-fuga' = 'fugas';
  filtroZona = 'todos';
  filtroEstado = 'todos';
  busqueda = '';
  cargando = false;
  guardando = false;
  error = '';
  mensajeExito = '';

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];

  resumen: any = {
    totalSectores: 0,
    sectoresActivos: 0,
    sectoresCriticos: 0,
    totalFugas: 0,
    fugasActivas: 0,
    fugasGraves: 0,
    presionPromedio: 0,
    caudalTotal: 0,
    longitudTotal: 0,
    perdidaTotal: 0,
  };

  sectores: any[] = [];
  fugas: any[] = [];

  formularioSector: any = {
    nombre: '',
    zona: 'Zona Norte',
    estado: 'activo',
    presion: 0,
    caudal: 0,
    domiciliosConectados: 0,
    longitudRed: 0,
  };

  formularioFuga: any = {
    sector: '',
    zona: 'Zona Norte',
    ubicacion: '',
    severidad: 'leve',
    perdidaEstimada: 0,
    descripcion: '',
    reportadoPor: '',
  };

  modoEdicionSector = false;
  sectorEditandoId: number | null = null;

  constructor(private apiService: ApiService) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = { 'fugas': 'fugas', 'nueva': 'nueva-fuga' };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;

    this.apiService.getResumenRed().subscribe({
      next: (res) => { this.resumen = res; },
      error: () => {}
    });

    this.apiService.getSectores().subscribe({
      next: (data) => {
        this.sectores = data;
        this.cargando = false;
      },
      error: () => { this.cargando = false; }
    });

    this.apiService.getFugas().subscribe({
      next: (data) => {
        this.fugas = data.map(f => ({
          ...f,
          fechaDeteccion: new Date(f.fechaDeteccion).toLocaleString('es'),
        }));
      },
      error: () => {}
    });
  }

  get sectoresFiltrados(): any[] {
    return this.sectores.filter(s => {
      const coincideZona = this.filtroZona === 'todos' || s.zona === this.filtroZona;
      const coincideEstado = this.filtroEstado === 'todos' || s.estado === this.filtroEstado;
      const coincideBusqueda = !this.busqueda ||
        s.nombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        s.zona.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideZona && coincideEstado && coincideBusqueda;
    });
  }

  get fugasFiltradas(): any[] {
    return this.fugas.filter(f => {
      const coincideZona = this.filtroZona === 'todos' || f.zona === this.filtroZona;
      const coincideEstado = this.filtroEstado === 'todos' || f.estado === this.filtroEstado;
      return coincideZona && coincideEstado;
    });
  }

  get fugasActivas(): any[] {
    return this.fugas.filter(f => f.estado === 'detectada');
  }

  abrirNuevoSector(sector?: any): void {
    if (sector) {
      this.modoEdicionSector = true;
      this.sectorEditandoId = sector.id;
      this.formularioSector = { ...sector };
    } else {
      this.modoEdicionSector = false;
      this.sectorEditandoId = null;
      this.formularioSector = {
        nombre: '',
        zona: 'Zona Norte',
        estado: 'activo',
        presion: 0,
        caudal: 0,
        domiciliosConectados: 0,
        longitudRed: 0,
      };
    }
    this.tabActual = 'nuevo-sector';
  }

  guardarSector(): void {
    if (!this.formularioSector.nombre || !this.formularioSector.zona) {
      this.error = 'Completa todos los campos obligatorios';
      return;
    }

    this.guardando = true;
    this.error = '';

    if (this.modoEdicionSector && this.sectorEditandoId) {
      this.apiService.actualizarSector(
        this.sectorEditandoId, this.formularioSector
      ).subscribe({
        next: () => {
          this.mensajeExito = 'Sector actualizado correctamente';
          this.guardando = false;
          this.cargarDatos();
          this.tabActual = 'sectores';
          setTimeout(() => this.mensajeExito = '', 3000);
        },
        error: (err) => {
          this.error = mensajeError(err, 'Error al actualizar sector');
          this.guardando = false;
        }
      });
    } else {
      this.apiService.crearSector(this.formularioSector).subscribe({
        next: () => {
          this.mensajeExito = 'Sector creado correctamente';
          this.guardando = false;
          this.cargarDatos();
          this.tabActual = 'sectores';
          setTimeout(() => this.mensajeExito = '', 3000);
        },
        error: (err) => {
          this.error = mensajeError(err, 'Error al crear sector');
          this.guardando = false;
        }
      });
    }
  }

  eliminarSector(sector: any): void {
    if (!confirm(`Eliminar ${sector.nombre}?`)) return;
    this.apiService.eliminarSector(sector.id).subscribe({
      next: () => { this.cargarDatos(); },
      error: (err) => { alert(mensajeError(err, 'No se pudo eliminar el sector.')); }
    });
  }

  guardarFuga(): void {
    if (!this.formularioFuga.ubicacion?.trim() || this.formularioFuga.ubicacion.trim().length < 5) {
      this.error = 'Indica la ubicación exacta de la fuga (mín. 5 caracteres).';
      return;
    }
    if (!this.formularioFuga.sector?.trim()) this.formularioFuga.sector = this.formularioFuga.zona;

    this.guardando = true;
    this.error = '';

    this.apiService.crearFuga(this.formularioFuga).subscribe({
      next: () => {
        this.mensajeExito = 'Fuga registrada correctamente';
        this.guardando = false;
        this.cargarDatos();
        this.tabActual = 'fugas';
        setTimeout(() => this.mensajeExito = '', 3000);
      },
      error: (err) => {
        this.error = mensajeError(err, 'No se pudo registrar la fuga.');
        this.guardando = false;
      }
    });
  }

  atenderFuga(fuga: any): void {
    this.apiService.atenderFuga(fuga.id).subscribe({
      next: () => {
        fuga.estado = 'en_reparacion';
      },
      error: (err) => { alert(mensajeError(err, 'No se pudo actualizar la fuga.')); }
    });
  }

  repararFuga(fuga: any): void {
    this.apiService.repararFuga(fuga.id).subscribe({
      next: () => {
        fuga.estado = 'reparada';
      },
      error: (err) => { alert(mensajeError(err, 'No se pudo actualizar la fuga.')); }
    });
  }

  eliminarFuga(fuga: any): void {
    if (!confirm(`Eliminar registro de fuga en ${fuga.ubicacion}?`)) return;
    this.apiService.eliminarFuga(fuga.id).subscribe({
      next: () => { this.cargarDatos(); },
      error: (err) => { alert(mensajeError(err, 'No se pudo eliminar la fuga.')); }
    });
  }

  /** Orden de trabajo imprimible: el tecnico la lleva, la firma y la sella en el lugar */
  imprimirOrden(f: any): void {
    const e = (t: any) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
    const hoy = new Date().toLocaleString('es-BO');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Orden de trabajo N° ${e(f.id)}</title>
<style>
body{font-family:Arial,sans-serif;margin:32px;color:#111}
h1{margin:0;font-size:22px} .sub{color:#555;margin:2px 0 18px}
table{width:100%;border-collapse:collapse;margin-bottom:14px}
td,th{border:1px solid #888;padding:8px;font-size:14px;vertical-align:top} th{background:#eee;text-align:left;width:32%}
.firmas{display:flex;gap:24px;margin-top:40px} .firma{flex:1;text-align:center;font-size:13px}
.linea{border-top:1px solid #000;margin-top:60px;padding-top:4px}
.caja{height:70px}
@media print{button{display:none}}
</style></head><body>
<h1>AquaMonitor — ORDEN DE TRABAJO N° ${e(f.id)}</h1>
<div class="sub">Reparación de fuga · Emitida el ${e(hoy)}</div>
<table>
<tr><th>Zona</th><td>${e(f.zona)}</td></tr>
<tr><th>Referencia (barrio / domicilio)</th><td>${e(f.sector)}</td></tr>
<tr><th>Ubicación exacta</th><td>${e(f.ubicacion)}</td></tr>
<tr><th>Severidad</th><td>${e(f.severidad)}</td></tr>
<tr><th>Pérdida estimada</th><td>${e(f.perdidaEstimada)} L/h</td></tr>
<tr><th>Descripción del problema</th><td>${e(f.descripcion || '—')}</td></tr>
<tr><th>Reportado por</th><td>${e(f.reportadoPor || '—')}</td></tr>
<tr><th>Fecha de detección</th><td>${e(f.fechaDeteccion)}</td></tr>
</table>
<table>
<tr><th>Técnico responsable</th><td class="caja"></td></tr>
<tr><th>Fecha y hora de llegada</th><td class="caja"></td></tr>
<tr><th>Trabajo realizado</th><td class="caja"></td></tr>
<tr><th>Materiales utilizados</th><td class="caja"></td></tr>
<tr><th>Fecha y hora de finalización</th><td class="caja"></td></tr>
</table>
<div class="firmas">
<div class="firma"><div class="linea">Firma del técnico</div></div>
<div class="firma"><div class="linea">Firma y sello del cliente / encargado del lugar</div></div>
<div class="firma"><div class="linea">Sello de la entidad</div></div>
</div>
<p style="margin-top:30px"><button onclick="window.print()">Imprimir</button></p>
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>
</body></html>`;
    const w = window.open('', '_blank');
    if (!w) {
      alert('El navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir la orden.');
      return;
    }
    w.document.write(html);
    w.document.close();
  }

  cancelar(): void {
    this.tabActual = 'resumen';
    this.error = '';
    this.modoEdicionSector = false;
    this.sectorEditandoId = null;
  }

  getEstadoSectorColor(estado: string): string {
    const colores: Record<string, string> = {
      activo: '#27ae60',
      alerta: '#f39c12',
      critico: '#e74c3c',
      mantenimiento: '#9b59b6',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoSectorLabel(estado: string): string {
    const labels: Record<string, string> = {
      activo: 'Activo',
      alerta: 'Alerta',
      critico: 'Critico',
      mantenimiento: 'Mantenimiento',
    };
    return labels[estado] || estado;
  }

  getEstadoFugaColor(estado: string): string {
    const colores: Record<string, string> = {
      detectada: '#e74c3c',
      en_reparacion: '#f39c12',
      reparada: '#27ae60',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoFugaLabel(estado: string): string {
    const labels: Record<string, string> = {
      detectada: 'Detectada',
      en_reparacion: 'En reparacion',
      reparada: 'Reparada',
    };
    return labels[estado] || estado;
  }

  getSeveridadColor(severidad: string): string {
    const colores: Record<string, string> = {
      leve: '#27ae60',
      moderada: '#f39c12',
      grave: '#e74c3c',
    };
    return colores[severidad] || '#94b5cc';
  }

  getPresionColor(presion: number): string {
    if (presion >= 40 && presion <= 60) return '#27ae60';
    if (presion >= 30 && presion < 40) return '#f39c12';
    if (presion === 0) return '#7f8c8d';
    return '#e74c3c';
  }

  getPresionBarra(presion: number): number {
    return Math.min((presion / 80) * 100, 100);
  }
}