import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../shared/services/api';
import { mensajeError } from '../../shared/mensaje-error';

@Component({
  selector: 'app-prototipos',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './prototipos.html',
  styleUrls: ['./prototipos.css']
})
export class Prototipos implements OnInit, OnDestroy {

  estado: any = { activa: false, tanques: [] };
  cargando = false;
  error = '';
  mensaje = '';
  rol = localStorage.getItem('rol') || '';
  private intervalo: any;

  constructor(private api: ApiService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.refrescar();
    this.intervalo = setInterval(() => this.refrescar(), 4000);
  }

  ngOnDestroy(): void { clearInterval(this.intervalo); }

  refrescar(): void {
    this.api.getSimulacion().subscribe({
      next: (e) => { this.estado = e; this.cdr.detectChanges(); },
      error: (err) => { this.error = mensajeError(err, 'No se pudo leer la simulación.'); this.cdr.detectChanges(); }
    });
  }

  accion(a: 'iniciar' | 'detener' | 'eliminar'): void {
    if (a === 'eliminar' && !confirm('Se eliminarán los 10 prototipos simulados y todos sus datos. ¿Continuar?')) return;
    this.cargando = true;
    this.error = '';
    this.mensaje = '';
    this.api.accionSimulacion(a).subscribe({
      next: (r) => {
        this.estado = r;
        if (r.mensaje) this.mensaje = r.mensaje;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.error = mensajeError(err, 'No se pudo completar la acción.');
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  forzar(t: any, escenario: string): void {
    this.api.escenarioSimulacion(t.id, escenario).subscribe({
      next: (r) => { this.estado = r; this.cdr.detectChanges(); },
      error: (err) => { this.error = mensajeError(err, 'No se pudo cambiar el escenario.'); this.cdr.detectChanges(); }
    });
  }

  get contadores() {
    const c = { ok: 0, advertencia: 0, critico: 0 } as Record<string, number>;
    this.estado.tanques.forEach((t: any) => c[t.general]++);
    return c;
  }

  color(g: string): string {
    return g === 'ok' ? '#27ae60' : g === 'advertencia' ? '#f39c12' : '#e74c3c';
  }
  etiqueta(g: string): string {
    return g === 'ok' ? 'Normal' : g === 'advertencia' ? 'Advertencia' : 'Crítico';
  }
}
