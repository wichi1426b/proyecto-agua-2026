import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { escucharSubRuta } from '../../shared/sub-ruta';
import { ApiService } from '../../shared/services/api';

interface NormaItem {
  codigo: string;
  nombre: string;
  tipo: 'iso' | 'ley' | 'decreto';
  descripcion: string;
  ambito: string;
  fechaVigencia: string;
  cumplimiento: number;
  estado: 'cumple' | 'parcial' | 'incumple';
  articulos: ArticuloNorma[];
  acciones: string[];
}

interface ArticuloNorma {
  numero: string;
  titulo: string;
  descripcion: string;
  cumple: boolean;
  evidencia: string;
}

@Component({
  selector: 'app-normativa',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './normativa.html',
  styleUrls: ['./normativa.css']
})
export class Normativa implements OnInit {

  tabActual = 'resumen';
  normaSeleccionada: NormaItem | null = null;
  filtroTipo: 'todos' | 'iso' | 'ley' | 'decreto' = 'todos';

  resumenAlertas: any = {
    totalActivas: 0,
    criticas: 0,
    warnings: 0,
    info: 0,
  };

  constructor(
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    escucharSubRuta((sub) => {
      const codigos: Record<string, string> = {
        iso24512: 'ISO-24512', iso24510: 'ISO-24510', iso27001: 'ISO-27001',
        ley2066: 'LEY-2066', ley300: 'LEY-300', ds24176: 'DS-24176',
      };
      const norma = this.normas.find((n) => n.codigo === codigos[sub]);
      if (norma) {
        this.normaSeleccionada = norma;
        this.tabActual = 'detalle';
      }
    });
  }

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    this.apiService.getResumenAlertas().subscribe({
      next: (res) => {
        this.resumenAlertas = res;
        this.actualizarCumplimiento();
        this.cdr.detectChanges();
      },
      error: () => {}
    });

    this.apiService.getResumenCalidad().subscribe({
      next: (res) => {
        const ds24176 = this.normas.find(n => n.codigo === 'DS-24176');
        if (ds24176) {
          ds24176.cumplimiento = res.cumplimientoDS24176 || 71;
          ds24176.estado = res.cumplimientoDS24176 >= 80 ? 'parcial' : 'parcial';
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  actualizarCumplimiento(): void {
    const iso24512 = this.normas.find(n => n.codigo === 'ISO-24512');
    if (iso24512 && this.resumenAlertas.criticas > 0) {
      const art43 = iso24512.articulos.find(a => a.numero === '4.3');
      if (art43) {
        art43.cumple = false;
        art43.evidencia = `${this.resumenAlertas.criticas} alertas criticas activas en el sistema`;
      }
      iso24512.cumplimiento = Math.max(60, 100 - (this.resumenAlertas.criticas * 10));
    }
    this.cdr.detectChanges();
  }

  normas: NormaItem[] = [
    {
      codigo: 'ISO-24512',
      nombre: 'ISO 24512:2007',
      tipo: 'iso',
      descripcion: 'Actividades relacionadas con los servicios de agua potable y saneamiento. Directrices para la gestion de los sistemas de abastecimiento de agua potable.',
      ambito: 'Internacional',
      fechaVigencia: '2007',
      cumplimiento: 78,
      estado: 'parcial',
      articulos: [
        {
          numero: '4.1',
          titulo: 'Control de reservorios',
          descripcion: 'Supervision y control de niveles en reservorios y tanques de almacenamiento',
          cumple: true,
          evidencia: 'Sistema de monitoreo IoT con sensores ultrasonicos en todos los tanques principales'
        },
        {
          numero: '4.2',
          titulo: 'Redes de distribucion',
          descripcion: 'Supervision de la red de distribucion incluyendo presion y caudal',
          cumple: true,
          evidencia: 'Monitoreo de presion y caudal por sector — 8 sectores monitoreados en MySQL'
        },
        {
          numero: '4.3',
          titulo: 'Calidad del agua',
          descripcion: 'Control de parametros de calidad en toda la red',
          cumple: false,
          evidencia: 'pH fuera de rango en Zona Sur — sensor PH-4502C detectando 5.8'
        },
        {
          numero: '5.1',
          titulo: 'Niveles operativos',
          descripcion: 'Definicion y control de niveles minimo, optimo y critico',
          cumple: true,
          evidencia: 'Umbrales configurados: critico menor 25%, minimo 25-49%, optimo mayor 50%'
        },
        {
          numero: '5.2',
          titulo: 'Generacion de alertas',
          descripcion: 'Sistema automatico de alertas ante condiciones criticas',
          cumple: true,
          evidencia: 'Modulo de alertas activo — alertas generadas automaticamente desde MySQL'
        },
      ],
      acciones: [
        'Corregir pH en Zona Sur',
        'Ampliar monitoreo a tanques domiciliarios',
        'Implementar registro automatico de calidad cada 30 min'
      ]
    },
    {
      codigo: 'ISO-24510',
      nombre: 'ISO 24510:2007',
      tipo: 'iso',
      descripcion: 'Actividades relacionadas con los servicios de agua potable y saneamiento. Directrices para la evaluacion y mejora del servicio prestado a los usuarios.',
      ambito: 'Internacional',
      fechaVigencia: '2007',
      cumplimiento: 72,
      estado: 'parcial',
      articulos: [
        {
          numero: '3.1',
          titulo: 'Continuidad del suministro',
          descripcion: 'Garantizar el suministro continuo de agua potable a los usuarios',
          cumple: false,
          evidencia: 'Continuidad actual: 94.2% — meta: 95% — Zona Sur con interrupciones frecuentes'
        },
        {
          numero: '3.2',
          titulo: 'Presion de servicio',
          descripcion: 'Mantener presion adecuada en todos los puntos de la red',
          cumple: true,
          evidencia: '87.5% de sectores con presion dentro del rango optimo (40-60 PSI)'
        },
        {
          numero: '3.3',
          titulo: 'Cobertura de red',
          descripcion: 'Ampliar la cobertura del servicio a la mayor cantidad de domicilios',
          cumple: false,
          evidencia: 'Cobertura actual: 76.4% — meta: 80% — Zona Oeste con 43%'
        },
        {
          numero: '4.1',
          titulo: 'Tiempo de respuesta',
          descripcion: 'Respuesta rapida ante incidentes y fallas en el servicio',
          cumple: true,
          evidencia: 'Tiempo promedio de respuesta: 2.8 horas — meta: menos de 4 horas'
        },
        {
          numero: '4.2',
          titulo: 'Notificacion a usuarios',
          descripcion: 'Informar a los usuarios sobre interrupciones y mantenimientos',
          cumple: true,
          evidencia: 'Sistema de notificaciones activo — alertas enviadas automaticamente via WebSocket'
        },
      ],
      acciones: [
        'Mejorar continuidad en Zona Sur — meta 95%',
        'Ampliar red en Zona Oeste — cobertura actual 43%',
        'Reducir interrupciones no programadas'
      ]
    },
    {
      codigo: 'ISO-27001',
      nombre: 'ISO 27001:2022',
      tipo: 'iso',
      descripcion: 'Sistema de Gestion de Seguridad de la Informacion. Requisitos para establecer, implementar, mantener y mejorar un SGSI.',
      ambito: 'Internacional',
      fechaVigencia: '2022',
      cumplimiento: 85,
      estado: 'parcial',
      articulos: [
        {
          numero: '6.1',
          titulo: 'Autenticacion y autorizacion',
          descripcion: 'Control de acceso basado en roles con autenticacion segura',
          cumple: true,
          evidencia: 'JWT implementado en NestJS — 3 roles: administrador, operador, usuario final'
        },
        {
          numero: '6.2',
          titulo: 'Encriptacion de datos',
          descripcion: 'Proteccion de datos sensibles mediante encriptacion',
          cumple: true,
          evidencia: 'Passwords con bcrypt — comunicaciones HTTPS — datos sensibles encriptados'
        },
        {
          numero: '6.3',
          titulo: 'Auditoria y trazabilidad',
          descripcion: 'Registro de todas las acciones de usuarios en el sistema',
          cumple: true,
          evidencia: 'Modulo de auditoria activo en MySQL — registro de IP, usuario, accion y timestamp'
        },
        {
          numero: '6.4',
          titulo: 'Gestion de incidentes de seguridad',
          descripcion: 'Procedimientos para detectar y responder a incidentes de seguridad',
          cumple: false,
          evidencia: 'Pendiente: implementar modulo de deteccion de intrusiones (IDS)'
        },
        {
          numero: '6.5',
          titulo: 'Continuidad del negocio',
          descripcion: 'Plan de continuidad ante fallos del sistema',
          cumple: true,
          evidencia: 'Base de datos MySQL con backups automaticos — arquitectura con redundancia'
        },
      ],
      acciones: [
        'Implementar sistema de deteccion de intrusiones (IDS)',
        'Completar politica formal de seguridad de la informacion',
        'Realizar auditoria de seguridad trimestral'
      ]
    },
    {
      codigo: 'LEY-2066',
      nombre: 'Ley 2066',
      tipo: 'ley',
      descripcion: 'Ley de Prestacion y Utilizacion de Servicios de Agua Potable y Alcantarillado Sanitario. Bolivia.',
      ambito: 'Bolivia',
      fechaVigencia: '2000',
      cumplimiento: 88,
      estado: 'parcial',
      articulos: [
        {
          numero: 'Art. 12',
          titulo: 'Continuidad del servicio',
          descripcion: 'Garantizar la continuidad del servicio de agua potable a los usuarios',
          cumple: true,
          evidencia: 'Continuidad del 94.2% — monitoreo permanente de la red via AquaMonitor'
        },
        {
          numero: 'Art. 15',
          titulo: 'Notificacion de cortes',
          descripcion: 'Notificar a usuarios con anticipacion sobre cortes programados',
          cumple: true,
          evidencia: 'Sistema de notificaciones automaticas ante interrupciones detectadas'
        },
        {
          numero: 'Art. 18',
          titulo: 'Calidad del agua',
          descripcion: 'Garantizar la calidad del agua segun parametros establecidos',
          cumple: false,
          evidencia: 'pH fuera de rango en Zona Sur — accion correctiva en proceso'
        },
        {
          numero: 'Art. 22',
          titulo: 'Registro de usuarios',
          descripcion: 'Mantener registro actualizado de todos los usuarios del servicio',
          cumple: true,
          evidencia: 'Domicilios registrados en MySQL — sistema de gestion activo'
        },
      ],
      acciones: [
        'Corregir calidad de agua en Zona Sur',
        'Mejorar continuidad — meta legal: 95%',
        'Actualizar registro de domicilios pendientes'
      ]
    },
    {
      codigo: 'LEY-300',
      nombre: 'Ley 300',
      tipo: 'ley',
      descripcion: 'Ley Marco de la Madre Tierra y Desarrollo Integral para Vivir Bien. Promueve el uso sostenible de los recursos hidricos. Bolivia.',
      ambito: 'Bolivia',
      fechaVigencia: '2012',
      cumplimiento: 82,
      estado: 'parcial',
      articulos: [
        {
          numero: 'Art. 5',
          titulo: 'Uso sostenible del agua',
          descripcion: 'Promover el uso eficiente y sostenible del recurso hidrico',
          cumple: true,
          evidencia: 'Monitoreo de consumo por zonas en MySQL — alertas por consumo excesivo activas'
        },
        {
          numero: 'Art. 8',
          titulo: 'Monitoreo de consumo',
          descripcion: 'Registrar y analizar el consumo hidrico por sector',
          cumple: true,
          evidencia: 'Dashboard de consumo por zona — historial disponible en MySQL'
        },
        {
          numero: 'Art. 12',
          titulo: 'Reduccion de perdidas',
          descripcion: 'Implementar medidas para reducir fugas y perdidas en la red',
          cumple: false,
          evidencia: 'Fugas activas detectadas en MySQL — en proceso de atencion'
        },
        {
          numero: 'Art. 16',
          titulo: 'Reporte ambiental',
          descripcion: 'Generar reportes periodicos de uso del recurso hidrico',
          cumple: true,
          evidencia: 'Modulo de reportes activo — reporte de consumo disponible en PDF y Excel'
        },
      ],
      acciones: [
        'Reparar fugas activas en la red',
        'Implementar programa de reduccion de perdidas',
        'Generar reporte ambiental mensual'
      ]
    },
    {
      codigo: 'DS-24176',
      nombre: 'DS 24176',
      tipo: 'decreto',
      descripcion: 'Decreto Supremo 24176. Reglamento en Materia de Contaminacion Hidrica. Establece parametros de calidad para agua potable de consumo humano. Bolivia.',
      ambito: 'Bolivia',
      fechaVigencia: '1996',
      cumplimiento: 71,
      estado: 'parcial',
      articulos: [
        {
          numero: 'Anexo A.1',
          titulo: 'pH del agua',
          descripcion: 'El pH del agua potable debe estar entre 6.5 y 8.5',
          cumple: false,
          evidencia: 'Zona Sur: pH 5.8 — fuera del rango 6.5-8.5 — alerta critica activa en MySQL'
        },
        {
          numero: 'Anexo A.2',
          titulo: 'Turbidez',
          descripcion: 'La turbidez no debe exceder 5 NTU',
          cumple: false,
          evidencia: 'Zona Sur: turbidez 8.2 NTU — excede el limite de 5 NTU'
        },
        {
          numero: 'Anexo A.3',
          titulo: 'Cloro residual libre',
          descripcion: 'Cloro residual libre entre 0.2 y 1.0 mg/L',
          cumple: true,
          evidencia: 'Zonas Norte, Centro y Este dentro del rango — Zona Sur en revision'
        },
        {
          numero: 'Anexo A.4',
          titulo: 'Temperatura',
          descripcion: 'Temperatura del agua no debe exceder 30 grados Celsius',
          cumple: true,
          evidencia: 'Temperatura promedio: 16.4 grados C — dentro del limite de 30 grados C'
        },
        {
          numero: 'Anexo B.1',
          titulo: 'Contaminantes microbiologicos',
          descripcion: 'Ausencia de coliformes totales y E. coli en agua potable',
          cumple: true,
          evidencia: 'Muestras del ultimo mes sin deteccion de coliformes'
        },
      ],
      acciones: [
        'Correccion urgente de pH en Zona Sur — valor actual 5.8',
        'Reducir turbidez en Zona Sur — valor actual 8.2 NTU',
        'Reforzar proceso de cloracion en Zona Sur',
        'Implementar monitoreo automatico de turbidez via sensor'
      ]
    },
  ];

  get normasFiltradas(): NormaItem[] {
    if (this.filtroTipo === 'todos') return this.normas;
    return this.normas.filter(n => n.tipo === this.filtroTipo);
  }

  get totalCumple(): number {
    return this.normas.filter(n => n.estado === 'cumple').length;
  }

  get totalParcial(): number {
    return this.normas.filter(n => n.estado === 'parcial').length;
  }

  get totalIncumple(): number {
    return this.normas.filter(n => n.estado === 'incumple').length;
  }

  get cumplimientoGeneral(): number {
    const total = this.normas.reduce((acc, n) => acc + n.cumplimiento, 0);
    return Math.round(total / this.normas.length);
  }

  verDetalle(norma: NormaItem): void {
    this.normaSeleccionada = norma;
    this.tabActual = 'detalle';
    this.cdr.detectChanges();
  }

  volverResumen(): void {
    this.normaSeleccionada = null;
    this.tabActual = 'resumen';
    this.cdr.detectChanges();
  }

  getEstadoColor(estado: string): string {
    const colores: Record<string, string> = {
      cumple: '#27ae60',
      parcial: '#f39c12',
      incumple: '#e74c3c',
    };
    return colores[estado] || '#94b5cc';
  }

  getEstadoLabel(estado: string): string {
    const labels: Record<string, string> = {
      cumple: 'Cumple',
      parcial: 'Cumplimiento parcial',
      incumple: 'Incumple',
    };
    return labels[estado] || estado;
  }

  getTipoColor(tipo: string): string {
    const colores: Record<string, string> = {
      iso: '#1e90d6',
      ley: '#9b59b6',
      decreto: '#f39c12',
    };
    return colores[tipo] || '#94b5cc';
  }

  getTipoLabel(tipo: string): string {
    const labels: Record<string, string> = {
      iso: 'ISO Internacional',
      ley: 'Ley Bolivia',
      decreto: 'Decreto Supremo',
    };
    return labels[tipo] || tipo;
  }
}
