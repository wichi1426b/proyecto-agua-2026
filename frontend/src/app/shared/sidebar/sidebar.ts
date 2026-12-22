import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { WebsocketService } from '../services/websocket';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css']
})
export class Sidebar implements OnInit, OnDestroy {

  collapsed = false;
  alertasActivas = 0;
  private suscripciones: Subscription[] = [];

  constructor(
    public router: Router,
    private wsService: WebsocketService,
  ) {}

  // Roles que pueden ver cada opcion (debe coincidir con data.roles de app.routes.ts)
  private readonly rolesPorItem: Record<string, string[]> = {
    dashboard: ['administrador', 'operador'],
    'mi-agua': ['usuario'],
    'mis-tanques': ['usuario'],
    'mi-domicilio': ['usuario'],
    'mis-notificaciones': ['usuario'],
    alertas: ['administrador', 'operador'],
    red: ['administrador', 'operador'],
    tanques: ['administrador', 'operador'],
    calidad: ['administrador', 'operador'],
    iot: ['administrador', 'operador'],
    prediccion: ['administrador', 'operador'],
    reportes: ['administrador', 'operador'],
    normativa: ['administrador', 'operador'],
    domicilios: ['administrador'],
    zonas: ['administrador'],
    usuarios: ['administrador'],
    config: ['administrador'],
  };

  /** Menu filtrado segun el rol: cada usuario solo ve lo que puede abrir */
  navVisible: any[] = [];

  ngOnInit(): void {
    const rol = localStorage.getItem('rol') || '';
    this.navVisible = this.navSections
      .map((seccion) => ({
        ...seccion,
        items: seccion.items
          .filter((i: any) => {
            const permitidos = this.rolesPorItem[i.id];
            return !permitidos || permitidos.includes(rol);
          })
          .map((i: any) => {
            // Cada opcion es un boton que abre su pagina; las subsecciones viven como pestañas dentro de ella
            let ruta: string = i.children?.[0]?.route || i.route || '';
            // Normativa abre en el resumen general (no en el detalle de una norma)
            if (i.id === 'normativa') ruta = '/normativa/resumen';
            return { id: i.id, label: i.label, icon: i.icon, route: ruta, base: '/' + ruta.split('/')[1] };
          }),
      }))
      .filter((seccion) => seccion.items.length > 0);

    this.escucharAlertas();
  }

  ngOnDestroy(): void {
    this.suscripciones.forEach(s => s.unsubscribe());
  }

  escucharAlertas(): void {
    // Actualizar contador de alertas en tiempo real via WebSocket
    this.suscripciones.push(
      this.wsService.alertaNueva$.subscribe(() => {
        this.alertasActivas++;
      })
    );
  }

  navSections = [
    {
      sectionLabel: 'Mi servicio',
      items: [
        { id: 'mi-agua', label: 'Mi agua', icon: 'calidad', route: '/mi-agua' },
        { id: 'mis-tanques', label: 'Mis tanques', icon: 'tanques', route: '/mis-tanques' },
        { id: 'mi-domicilio', label: 'Mi domicilio', icon: 'domicilios', route: '/mi-domicilio' },
        { id: 'mis-notificaciones', label: 'Notificaciones', icon: 'alertas', route: '/mis-notificaciones' },
      ]
    },
    {
      sectionLabel: 'Principal',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', route: '/dashboard' },
        {
          id: 'alertas', label: 'Alertas y Notificaciones', icon: 'alertas',
          get badge() { return 0; },
          children: [
            { label: 'Alertas activas', route: '/alertas/activas' },
            { label: 'Historial de alertas', route: '/alertas/historial' },
            { label: 'Configurar umbrales', route: '/alertas/umbrales' },
            { label: 'Notificaciones externas', route: '/alertas/externas' },
          ]
        }
      ]
    },
    {
      sectionLabel: 'Monitoreo en Tiempo Real',
      items: [
        {
          id: 'red', label: 'Red Principal', icon: 'red',
          children: [
            { label: 'Estado de la red', route: '/red/estado' },
            { label: 'Mapa geografico', route: '/red/mapa' },
            { label: 'Zonas de distribucion', route: '/red/zonas' },
            { label: 'Deteccion de fugas', route: '/red/fugas' },
            { label: 'Presion y caudal', route: '/red/presion' },
          ]
        },
        {
          id: 'tanques', label: 'Tanques de Almacenamiento', icon: 'tanques',
          children: [
            { label: 'Tanques red principal', route: '/tanques/principal' },
            { label: 'Tanques domiciliarios', route: '/tanques/domiciliarios' },
            { label: 'Niveles en tiempo real', route: '/tanques/niveles' },
            { label: 'Historial de niveles', route: '/tanques/historial' },
          ]
        },
        {
          id: 'calidad', label: 'Calidad del Agua', icon: 'calidad',
          children: [
            { label: 'Lectura de pH (PH-4502C)', route: '/calidad/ph' },
            { label: 'Turbidez y contaminantes', route: '/calidad/turbidez' },
            { label: 'Historial de calidad', route: '/calidad/historial' },
            { label: 'Cumplimiento DS 24176', route: '/calidad/normativa' },
          ]
        },
        {
          id: 'iot', label: 'Dispositivos IoT', icon: 'iot',
          children: [
            { label: 'Estado de sensores', route: '/iot/estado' },
            { label: 'Sensores ultrasonicos', route: '/iot/ultrasonicos' },
            { label: 'Modulos Arduino', route: '/iot/arduino' },
            { label: 'Comunicacion MQTT', route: '/iot/mqtt' },
            { label: 'Logs de dispositivos', route: '/iot/logs' },
          ]
        }
      ]
    },
    {
      sectionLabel: 'Gestion',
      items: [
        {
          id: 'domicilios', label: 'Domicilios', icon: 'domicilios',
          children: [
            { label: 'Lista de domicilios', route: '/domicilios/lista' },
            { label: 'Registrar domicilio', route: '/domicilios/nuevo' },
            { label: 'Mapa de ubicaciones', route: '/domicilios/mapa' },
            { label: 'Solicitudes pendientes', route: '/domicilios/solicitudes' },
            { label: 'Instalaciones tecnicas', route: '/domicilios/instalaciones' },
          ]
        },
        {
          id: 'zonas', label: 'Zonas y Sectores', icon: 'zonas',
          children: [
            { label: 'Gestion de zonas', route: '/zonas/lista' },
            { label: 'Clasificacion critica', route: '/zonas/criticas' },
            { label: 'Consumo por zona', route: '/zonas/consumo' },
            { label: 'Priorizacion distribucion', route: '/zonas/priorizacion' },
          ]
        },
        {
          id: 'usuarios', label: 'Usuarios y Roles', icon: 'usuarios',
          children: [
            { label: 'Lista de usuarios', route: '/usuarios/lista' },
            { label: 'Administradores', route: '/usuarios/admins' },
            { label: 'Operadores', route: '/usuarios/operadores' },
            { label: 'Usuarios finales', route: '/usuarios/finales' },
            { label: 'Gestion de roles (JWT)', route: '/usuarios/roles' },
          ]
        }
      ]
    },
    {
      sectionLabel: 'Analitica e Inteligencia',
      items: [
        {
          id: 'prediccion', label: 'Prediccion y Tendencias', icon: 'prediccion',
          children: [
            { label: 'Prediccion desabastecimiento', route: '/prediccion/desabasto' },
            { label: 'Analisis de consumo', route: '/prediccion/consumo' },
            { label: 'Zonas de riesgo', route: '/prediccion/riesgo' },
            { label: 'Comportamiento hidrico', route: '/prediccion/comportamiento' },
          ]
        },
        {
          id: 'reportes', label: 'Reportes y Auditoria', icon: 'reportes',
          children: [
            { label: 'Reportes de calidad', route: '/reportes/calidad' },
            { label: 'Continuidad del servicio', route: '/reportes/continuidad' },
            { label: 'Indicadores ISO 24510', route: '/reportes/iso24510' },
            { label: 'Exportar datos', route: '/reportes/exportar' },
          ]
        }
      ]
    },
    {
      sectionLabel: 'Normativa y Cumplimiento',
      items: [
        {
          id: 'normativa', label: 'Normativa / Estandares', icon: 'normativa',
          children: [
            { label: 'ISO 24512 — Reservorios', route: '/normativa/iso24512' },
            { label: 'ISO 24510 — Calidad servicio', route: '/normativa/iso24510' },
            { label: 'ISO 27001 — Seguridad', route: '/normativa/iso27001' },
            { label: 'Ley 2066 — Continuidad', route: '/normativa/ley2066' },
            { label: 'Ley 300 — Uso sostenible', route: '/normativa/ley300' },
            { label: 'DS 24176 — Parametros', route: '/normativa/ds24176' },
          ]
        }
      ]
    },
    {
      sectionLabel: 'Sistema',
      items: [
        {
          id: 'config', label: 'Configuracion', icon: 'config',
          children: [
            { label: 'Parametros del sistema', route: '/config/parametros' },
            { label: 'Umbrales de alerta', route: '/config/umbrales' },
            { label: 'Integraciones MQTT', route: '/config/mqtt' },
            { label: 'WebSocket / API', route: '/config/api' },
            { label: 'Seguridad y acceso', route: '/config/seguridad' },
          ]
        },
        { id: 'logout', label: 'Cerrar sesion', icon: 'logout' }
      ]
    }
  ];
  getRoute(item: any): string {
  return item.route || '';
  }
  toggleSidebar(): void {
    this.collapsed = !this.collapsed;
  }

  isParentActive(item: any): boolean {
    const url = this.router.url;
    const base: string = item.base || item.route;
    return !!base && (url === base || url.startsWith(base + '/'));
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  getNombre(): string {
    return localStorage.getItem('nombre') || 'Usuario';
  }

  getRol(): string {
    return localStorage.getItem('rol') || 'Sin rol';
  }

  cerrarSesion(): void {
    this.wsService.desconectar();
    localStorage.clear();
    this.router.navigate(['/login']);
  }

  getAlertasBadge(): number {
    return this.alertasActivas;
  }
}