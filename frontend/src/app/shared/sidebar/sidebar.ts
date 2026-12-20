import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, NavigationEnd } from '@angular/router';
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
  openMenuId: string | null = null;
  alertasActivas = 0;
  private suscripciones: Subscription[] = [];

  constructor(
    public router: Router,
    private wsService: WebsocketService,
  ) {}

  // Roles que pueden ver cada opcion (debe coincidir con data.roles de app.routes.ts)
  private readonly rolesPorItem: Record<string, string[]> = {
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
        items: seccion.items.filter((i: any) => {
          const permitidos = this.rolesPorItem[i.id];
          return !permitidos || permitidos.includes(rol);
        }),
      }))
      .filter((seccion) => seccion.items.length > 0);

    this.escucharAlertas();
    this.sincronizarMenuConUrl();
    // Mantener abierto el menu de la seccion actual (tambien al recargar o entrar por URL)
    this.suscripciones.push(
      this.router.events.subscribe((e) => {
        if (e instanceof NavigationEnd) this.sincronizarMenuConUrl();
      })
    );
  }

  private sincronizarMenuConUrl(): void {
    if (this.collapsed) return;
    const url = this.router.url;
    for (const seccion of this.navVisible) {
      for (const item of seccion.items as any[]) {
        if (item.children?.some((c: any) => url.startsWith(c.route))) {
          this.openMenuId = item.id;
          return;
        }
      }
    }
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
    if (this.collapsed) this.openMenuId = null;
  }

  /**
   * Clic en un menu padre: se abre su submenu y se navega a su primera opcion,
   * asi la pagina carga de inmediato sin necesitar un segundo clic.
   * Si ya estas dentro de esa seccion, el clic solo abre/cierra el submenu.
   */
  onParentClick(item: any): void {
    const yaDentro = this.isParentActive(item);
    if (yaDentro) {
      this.openMenuId = this.openMenuId === item.id ? null : item.id;
      return;
    }
    this.openMenuId = item.id;
    const primera = item.children?.[0]?.route;
    if (primera) this.router.navigate([primera]);
  }

  toggleMenu(id: string): void {
    this.openMenuId = this.openMenuId === id ? null : id;
  }

  isOpen(id: string): boolean {
    return this.openMenuId === id;
  }

  isParentActive(item: any): boolean {
    const url = this.router.url;
    if (item.route) return url.startsWith(item.route);
    if (item.children) {
      return item.children.some((child: any) => url.startsWith(child.route));
    }
    return false;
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