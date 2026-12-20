import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface LecturaCalidad {
  id: number;
  tanqueId: number;
  tanqueNombre: string;
  zona: string;
  ph: number;
  turbidez: number;
  cloro: number;
  temperatura: number;
  estado: 'optimo' | 'aceptable' | 'critico';
  fechaMedicion: string;
  cumpleDS24176?: boolean;
}

interface ResumenCalidad {
  totalMediciones: number;
  phFueraRango: number;
  turbidezAlta: number;
  phPromedio: number;
  turbidezPromedio: number;
  cumplimientoDS24176: number;
}

interface ParametroDS24176 {
  nombre: string;
  unidad: string;
  minimo: number | null;
  maximo: number;
  descripcion: string;
}

@Component({
  selector: 'app-calidad',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calidad.html',
  styleUrls: ['./calidad.css']
})
export class Calidad implements OnInit {

  tabActual: 'resumen' | 'historial' | 'zonas' | 'normativa' | 'registrar' = 'resumen';
  filtroZona = 'todos';
  filtroEstado: 'todos' | 'optimo' | 'aceptable' | 'critico' = 'todos';
  busqueda = '';
  cargando = false;
  guardando = false;
  error = '';
  mensajeExito = '';

  zonas = ['Zona Norte', 'Zona Sur', 'Zona Centro', 'Zona Este', 'Zona Oeste'];

  resumen: ResumenCalidad = {
    totalMediciones: 0,
    phFueraRango: 0,
    turbidezAlta: 0,
    phPromedio: 0,
    turbidezPromedio: 0,
    cumplimientoDS24176: 0,
  };

  lecturas: LecturaCalidad[] = [];
  lecturasZonas: any[] = [];
  ultimasLecturas: LecturaCalidad[] = [];

  formulario = {
    tanqueId: 1,
    tanqueNombre: 'Tanque Principal Norte',
    zona: 'Zona Norte',
    ph: 7.0,
    turbidez: 2.0,
    cloro: 0.5,
    temperatura: 16.0,
    observaciones: '',
  };

  tanquesDisponibles = [
    { id: 1, nombre: 'Tanque Principal Norte', zona: 'Zona Norte' },
    { id: 2, nombre: 'Tanque Principal Sur', zona: 'Zona Sur' },
    { id: 3, nombre: 'Tanque Principal Centro', zona: 'Zona Centro' },
    { id: 4, nombre: 'Tanque Principal Este', zona: 'Zona Este' },
  ];

  readonly DS24176 = {
    PH_MIN: 6.5,
    PH_MAX: 8.5,
    TURBIDEZ_MAX: 5,
    CLORO_MIN: 0.2,
    CLORO_MAX: 1.0,
    TEMPERATURA_MAX: 30,
  };

  parametrosDS24176: ParametroDS24176[] = [
    {
      nombre: 'Potencial de Hidrogeno (pH)',
      unidad: 'Unidades pH',
      minimo: 6.5,
      maximo: 8.5,
      descripcion: 'Indica la acidez o alcalinidad del agua. Fuera de rango puede causar corrosion en tuberias o irritacion.'
    },
    {
      nombre: 'Turbidez',
      unidad: 'NTU',
      minimo: null,
      maximo: 5,
      descripcion: 'Mide la claridad del agua. Alta turbidez indica presencia de particulas en suspension.'
    },
    {
      nombre: 'Cloro residual libre',
      unidad: 'mg/L',
      minimo: 0.2,
      maximo: 1.0,
      descripcion: 'Desinfectante del agua. Por debajo del minimo no protege, por encima puede ser toxico.'
    },
    {
      nombre: 'Temperatura',
      unidad: 'grados C',
      minimo: null,
      maximo: 30,
      descripcion: 'Afecta el crecimiento de microorganismos y la eficacia del cloro.'
    },
    {
      nombre: 'Conductividad electrica',
      unidad: 'uS/cm',
      minimo: null,
      maximo: 1500,
      descripcion: 'Indica la cantidad de sales disueltas. Alta conductividad sugiere contaminacion mineral.'
    },
  ];

  constructor(
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const mapa: Record<string, any> = {
        'ph': 'resumen',
        'turbidez': 'resumen',
        'historial': 'historial',
        'normativa': 'normativa',
      };
      if (mapa[sub]) this.tabActual = mapa[sub];
    });
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.cargando = true;

    this.apiService.getResumenCalidad().subscribe({
      next: (res) => {
        this.resumen = res;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getCalidad(50).subscribe({
      next: (lecturas) => {
        this.lecturas = lecturas.map(l => ({
          ...l,
          fechaMedicion: new Date(l.fechaMedicion).toLocaleString('es'),
        }));
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });

    this.apiService.getCalidadPorZonas().subscribe({
      next: (zonas) => {
        this.lecturasZonas = zonas;
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getUltimasLecturas().subscribe({
      next: (ultimas) => {
        this.ultimasLecturas = ultimas.map(l => ({
          ...l,
          fechaMedicion: new Date(l.fechaMedicion).toLocaleString('es'),
        }));
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  get lecturasFiltradas(): LecturaCalidad[] {
    return this.lecturas.filter(l => {
      const coincideZona = this.filtroZona === 'todos' || l.zona === this.filtroZona;
      const coincideEstado = this.filtroEstado === 'todos' || l.estado === this.filtroEstado;
      const coincideBusqueda = !this.busqueda ||
        l.tanqueNombre.toLowerCase().includes(this.busqueda.toLowerCase()) ||
        l.zona.toLowerCase().includes(this.busqueda.toLowerCase());
      return coincideZona && coincideEstado && coincideBusqueda;
    });
  }

  get totalOptimo(): number {
    return this.ultimasLecturas.filter(l => l.estado === 'optimo').length;
  }

  get totalAceptable(): number {
    return this.ultimasLecturas.filter(l => l.estado === 'aceptable').length;
  }

  get totalCritico(): number {
    return this.ultimasLecturas.filter(l => l.estado === 'critico').length;
  }

  onTanqueChange(): void {
    const tanque = this.tanquesDisponibles.find(
      t => t.id === Number(this.formulario.tanqueId)
    );
    if (tanque) {
      this.formulario.tanqueNombre = tanque.nombre;
      this.formulario.zona = tanque.zona;
      this.cdr.detectChanges();
    }
  }

  registrarMedicion(): void {
    this.guardando = true;
    this.error = '';
    this.mensajeExito = '';

    this.apiService.registrarCalidad(this.formulario).subscribe({
      next: () => {
        this.mensajeExito = 'Medicion registrada correctamente';
        this.guardando = false;
        this.cargarDatos();
        this.tabActual = 'resumen';
        this.cdr.detectChanges();
        setTimeout(() => {
          this.mensajeExito = '';
          this.cdr.detectChanges();
        }, 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Error al registrar medicion';
        this.guardando = false;
        this.cdr.detectChanges();
      }
    });
  }

  getPHEstado(ph: number): string {
    if (!ph) return 'Sin datos';
    if (ph >= this.DS24176.PH_MIN && ph <= this.DS24176.PH_MAX) return 'Dentro del rango';
    return 'Fuera del rango';
  }

  getPHColor(ph: number): string {
    if (!ph) return '#4a7fa8';
    if (ph >= this.DS24176.PH_MIN && ph <= this.DS24176.PH_MAX) return '#27ae60';
    return '#e74c3c';
  }

  getTurbidezColor(turbidez: number): string {
    if (!turbidez) return '#4a7fa8';
    if (turbidez <= this.DS24176.TURBIDEZ_MAX) return '#27ae60';
    if (turbidez <= this.DS24176.TURBIDEZ_MAX * 1.5) return '#f39c12';
    return '#e74c3c';
  }

  getCloroColor(cloro: number): string {
    if (!cloro) return '#4a7fa8';
    if (cloro >= this.DS24176.CLORO_MIN && cloro <= this.DS24176.CLORO_MAX) return '#27ae60';
    return '#f39c12';
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      optimo: '#27ae60',
      aceptable: '#f39c12',
      critico: '#e74c3c',
      fuera_rango: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      optimo: 'Optimo',
      aceptable: 'Aceptable',
      critico: 'Critico',
      fuera_rango: 'Fuera de rango',
    };
    return labels[estado] || estado;
  }

  getPHBarra(ph: number): number {
    return Math.min((ph / 14) * 100, 100);
  }

  getTurbidezBarra(turbidez: number): number {
    return Math.min((turbidez / 10) * 100, 100);
  }

  getPhEstado(ph: number): string {
    if (ph >= 6.5 && ph <= 8.5) return 'optimo';
    if ((ph >= 6.0 && ph < 6.5) || (ph > 8.5 && ph <= 9.0)) return 'aceptable';
    return 'fuera_rango';
  }

  getTurbidezEstado(turbidez: number): string {
    if (turbidez <= 2) return 'optimo';
    if (turbidez <= 5) return 'aceptable';
    return 'fuera_rango';
  }

  getCloroEstado(cloro: number): string {
    if (cloro >= 0.2 && cloro <= 1.0) return 'optimo';
    if (cloro > 1.0 && cloro <= 1.5) return 'aceptable';
    return 'fuera_rango';
  }
}
