import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { WebsocketService } from '../services/websocket';
import { ApiService } from '../services/api';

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
    private api: ApiService,
  ) {}

  nombreSistema = 'AquaMonitor';
  private sonidoAlertas = true;
  private ultimoTotalActivas: number | null = null;

  // Roles que pueden ver cada opcion (debe coincidir con data.roles de app.routes.ts)
  private readonly rolesPorItem: Record<string, string[]> = {
    dashboard: ['administrador', 'operador'],
    'mi-agua': ['usuario'],
    'mis-tanques': ['usuario'],
    'mi-domicilio': ['usuario'],
    'mis-notificaciones': ['usuario'],
    alertas: ['administrador', 'operador'],
    prototipos: ['administrador', 'operador'],
    red: ['administrador', 'operador'],
    tanques: ['administrador', 'operador'],
    calidad: ['administrador', 'operador'],
    iot: ['administrador', 'operador'],
    reportes: ['administrador', 'operador'],
    domicilios: ['administrador'],
    zonas: ['administrador'],
    usuarios: ['administrador'],
    config: ['administrador'],
  };

  /** Menu filtrado segun el rol: cada usuario solo ve lo que puede abrir */
  navVisible: any[] = [];

  ngOnInit(): void {
    const rol = localStorage.getItem('rol') || '';
    this.cargarConfiguracionPublica();
    if (rol === 'administrador' || rol === 'operador') this.vigilarAlertas();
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

  /** Nombre del sistema y sonido: vienen de Configuracion */
  private cargarConfiguracionPublica(): void {
    this.api.getConfiguracionPublica().subscribe({
      next: (c: any) => {
        this.nombreSistema = c.nombreSistema || 'AquaMonitor';
        this.sonidoAlertas = !!c.sonidoAlertas;
        if (c.nombreSistema) document.title = c.nombreSistema;
      },
      error: () => {}
    });
  }

  /** Cada 20 s revisa las alertas activas; si aumentan, suena un aviso (si esta activado) */
  private vigilarAlertas(): void {
    const revisar = () => this.api.getResumenAlertas().subscribe({
      next: (r: any) => {
        const total = r?.totalActivas ?? 0;
        if (this.ultimoTotalActivas !== null && total > this.ultimoTotalActivas && this.sonidoAlertas) {
          this.pitar();
        }
        this.ultimoTotalActivas = total;
        this.alertasActivas = total;
      },
      error: () => {}
    });
    revisar();
    const t = setInterval(revisar, 20000);
    this.suscripciones.push({ unsubscribe: () => clearInterval(t) } as any);
  }

  private pitar(): void {
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = 880; gain.gain.value = 0.15;
      osc.start(); osc.stop(ctx.currentTime + 0.35);
    } catch { /* el navegador puede bloquear el audio sin interaccion previa */ }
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
        { id: 'prototipos', label: 'Prototipos (simulación)', icon: 'iot', route: '/prototipos' },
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
          id: 'red', label: 'Fugas y reparaciones', icon: 'red',
          children: [
            { label: 'Fugas reportadas', route: '/red/fugas' },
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
      sectionLabel: 'Reportes',
      items: [
        {
          id: 'reportes', label: 'Reportes y Auditoria', icon: 'reportes',
          children: [
            { label: 'Reportes', route: '/reportes/calidad' },
            { label: 'Auditoría del sistema', route: '/reportes/auditoria' },
            { label: 'Datos sin asociar', route: '/reportes/integridad' },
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