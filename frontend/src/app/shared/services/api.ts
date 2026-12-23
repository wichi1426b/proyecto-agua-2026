import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

export interface LoginResponse {
  access_token: string;
  usuario: {
    id: number;
    nombre: string;
    apellido: string;
    email: string;
    rol: string;
    zona: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {

  private readonly BASE_URL = environment.apiUrl;

  constructor(
    private http: HttpClient,
    private router: Router,
  ) {}

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : '',
    });
  }

  // CLIENTE: su domicilio, sus tanques y el estado de su agua
  getMiResumen(): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/cliente/resumen`, { headers: this.getHeaders() });
  }

  guardarMiDomicilio(datos: any): Observable<any> {
    return this.http.put<any>(`${this.BASE_URL}/cliente/domicilio`, datos, { headers: this.getHeaders() });
  }

  getMisNotificaciones(): Observable<any> {
    return this.http.get<any>(`${this.BASE_URL}/cliente/notificaciones`, { headers: this.getHeaders() });
  }

  guardarMisNotificaciones(correo: boolean): Observable<any> {
    return this.http.put<any>(`${this.BASE_URL}/cliente/notificaciones`, { correo }, { headers: this.getHeaders() });
  }

  enviarNotificacionPrueba(): Observable<any> {
    return this.http.post<any>(`${this.BASE_URL}/cliente/notificaciones/prueba`, {}, { headers: this.getHeaders() });
  }

  // AUTH
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.BASE_URL}/auth/login`,
      { email, password }
    ).pipe(
      tap(res => {
        localStorage.setItem('token', res.access_token);
        localStorage.setItem('rol', res.usuario.rol);
        localStorage.setItem('nombre', res.usuario.nombre);
        localStorage.setItem('email', res.usuario.email);
        localStorage.setItem('usuarioId', res.usuario.id.toString());
      }),
      catchError(this.handleError)
    );
  }

  registro(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/auth/registro`, datos
    ).pipe(catchError(this.handleError));
  }

  validarCodigoAcceso(codigo: string): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/auth/validar-codigo`, { codigo }
    ).pipe(catchError(this.handleError));
  }

  // El cliente con codigo elige su contrasena y entra directo
  activarConCodigo(codigo: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(
      `${this.BASE_URL}/auth/activar-codigo`, { codigo, password }
    ).pipe(
      tap(res => {
        localStorage.setItem('token', res.access_token);
        localStorage.setItem('rol', res.usuario.rol);
        localStorage.setItem('nombre', res.usuario.nombre);
        localStorage.setItem('email', res.usuario.email);
        localStorage.setItem('usuarioId', res.usuario.id.toString());
      }),
      catchError(this.handleError)
    );
  }

  getEstadoSerial(): Observable<any> {
  return this.http.get(
    `${this.BASE_URL}/serial/estado`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}
  // NORMATIVA
getNormas(): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.BASE_URL}/auditoria/resumen`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getCumplimientoNormativo(): Observable<any> {
  return this.http.get(
    `${this.BASE_URL}/alertas/resumen`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}
// CONFIGURACION
getConfiguracionPublica(): Observable<any> {
  return this.http.get<any>(
    `${this.BASE_URL}/configuracion/publica`, { headers: this.getHeaders() }
  );
}

getConfiguracion(grupo?: string): Observable<any[]> {
  let url = `${this.BASE_URL}/configuracion`;
  if (grupo) url += `?grupo=${grupo}`;
  return this.http.get<any[]>(
    url, { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

guardarConfiguracion(datos: any[]): Observable<any> {
  return this.http.post(
    `${this.BASE_URL}/configuracion/guardar-todo`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

guardarUnConfiguracion(datos: any): Observable<any> {
  return this.http.post(
    `${this.BASE_URL}/configuracion`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

  // RED
getResumenRed(): Observable<any> {
  return this.http.get(
    `${this.BASE_URL}/red/resumen`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getSectores(): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.BASE_URL}/red/sectores`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

crearSector(datos: any): Observable<any> {
  return this.http.post(
    `${this.BASE_URL}/red/sectores`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

actualizarSector(id: number, datos: any): Observable<any> {
  return this.http.put(
    `${this.BASE_URL}/red/sectores/${id}`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

eliminarSector(id: number): Observable<any> {
  return this.http.delete(
    `${this.BASE_URL}/red/sectores/${id}`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getFugas(): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.BASE_URL}/red/fugas`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getFugasActivas(): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.BASE_URL}/red/fugas/activas`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

crearFuga(datos: any): Observable<any> {
  return this.http.post(
    `${this.BASE_URL}/red/fugas`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

atenderFuga(id: number): Observable<any> {
  return this.http.patch(
    `${this.BASE_URL}/red/fugas/${id}/atender`,
    {},
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

repararFuga(id: number): Observable<any> {
  return this.http.patch(
    `${this.BASE_URL}/red/fugas/${id}/reparar`,
    {},
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

eliminarFuga(id: number): Observable<any> {
  return this.http.delete(
    `${this.BASE_URL}/red/fugas/${id}`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

// AUDITORIA
getAuditoria(limite?: number): Observable<any[]> {
  let url = `${this.BASE_URL}/auditoria`;
  if (limite) url += `?limite=${limite}`;
  return this.http.get<any[]>(
    url, { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getResumenAuditoria(): Observable<any> {
  return this.http.get(
    `${this.BASE_URL}/auditoria/resumen`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

getAuditoriaPorUsuario(nombre: string): Observable<any[]> {
  return this.http.get<any[]>(
    `${this.BASE_URL}/auditoria/usuario?nombre=${nombre}`,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}

registrarAuditoria(datos: any): Observable<any> {
  return this.http.post(
    `${this.BASE_URL}/auditoria`,
    datos,
    { headers: this.getHeaders() }
  ).pipe(catchError(err => this.handleAuthError(err)));
}


  // USUARIOS
  getUsuarios(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/usuarios`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  crearUsuario(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/usuarios`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarUsuario(id: number, datos: any): Observable<any> {
    return this.http.put(
      `${this.BASE_URL}/usuarios/${id}`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  reportarFuga(datos: { descripcion: string; severidad: string }): Observable<any> {
    return this.http.post(`${this.BASE_URL}/cliente/fugas`, datos, { headers: this.getHeaders() })
      .pipe(catchError(err => this.handleAuthError(err)));
  }

  // Prototipos simulados
  getSimulacion(): Observable<any> {
    return this.http.get(`${this.BASE_URL}/simulacion/estado`, { headers: this.getHeaders() })
      .pipe(catchError(err => this.handleAuthError(err)));
  }
  accionSimulacion(accion: 'iniciar' | 'detener' | 'eliminar'): Observable<any> {
    return this.http.post(`${this.BASE_URL}/simulacion/${accion}`, {}, { headers: this.getHeaders() })
      .pipe(catchError(err => this.handleAuthError(err)));
  }
  escenarioSimulacion(id: number, escenario: string): Observable<any> {
    return this.http.post(`${this.BASE_URL}/simulacion/escenario/${id}`, { escenario }, { headers: this.getHeaders() })
      .pipe(catchError(err => this.handleAuthError(err)));
  }

  getReporteIntegridad(): Observable<any> {
    return this.http.get(`${this.BASE_URL}/integridad/reporte`,
      { headers: this.getHeaders() }).pipe(catchError(err => this.handleAuthError(err)));
  }

  limpiarIntegridad(): Observable<any> {
    return this.http.post(`${this.BASE_URL}/integridad/limpiar`, {},
      { headers: this.getHeaders() }).pipe(catchError(err => this.handleAuthError(err)));
  }

  aprobarUsuario(id: number): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/usuarios/${id}/aprobar`, {},
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  toggleEstadoUsuario(id: number): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/usuarios/${id}/estado`,
      {},
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  eliminarUsuario(id: number): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/usuarios/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // TANQUES
  getTanques(tipo?: string, zona?: string): Observable<any[]> {
    let url = `${this.BASE_URL}/tanques`;
    const params: string[] = [];
    if (tipo) params.push(`tipo=${tipo}`);
    if (zona) params.push(`zona=${zona}`);
    if (params.length) url += `?${params.join('&')}`;
    return this.http.get<any[]>(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getTanque(id: number): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/tanques/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenTanques(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/tanques/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  crearTanque(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/tanques`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarTanque(id: number, datos: any): Observable<any> {
    return this.http.put(
      `${this.BASE_URL}/tanques/${id}`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarLecturaTanque(id: number, datos: any): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/tanques/${id}/lectura`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  eliminarTanque(id: number): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/tanques/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // ZONAS
  getZonas(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/zonas`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenZonas(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/zonas/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  crearZona(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/zonas`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarZona(id: number, datos: any): Observable<any> {
    return this.http.put(
      `${this.BASE_URL}/zonas/${id}`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  eliminarZona(id: number): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/zonas/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // DOMICILIOS
  getDomicilios(zona?: string, estado?: string): Observable<any[]> {
    let url = `${this.BASE_URL}/domicilios`;
    const params: string[] = [];
    if (zona) params.push(`zona=${zona}`);
    if (estado) params.push(`estado=${estado}`);
    if (params.length) url += `?${params.join('&')}`;
    return this.http.get<any[]>(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenDomicilios(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/domicilios/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getDomiciliosPendientes(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/domicilios/pendientes`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  crearDomicilio(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/domicilios`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarDomicilio(id: number, datos: any): Observable<any> {
    return this.http.put(
      `${this.BASE_URL}/domicilios/${id}`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  instalarDomicilio(id: number, tanqueAsignado: string): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/domicilios/${id}/instalar`,
      { tanqueAsignado },
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  eliminarDomicilio(id: number): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/domicilios/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // ALERTAS
  getAlertas(zona?: string): Observable<any[]> {
    let url = `${this.BASE_URL}/alertas`;
    if (zona) url += `?zona=${zona}`;
    return this.http.get<any[]>(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getAlertasActivas(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/alertas/activas`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenAlertas(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/alertas/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  atenderAlerta(id: number, cuerpo: { accion?: 'revisada' | 'enviar_personal'; dias?: number } = {}): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/alertas/${id}/atender`,
      cuerpo,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  limpiarAlertas(modo: 'atendidas' | 'todas'): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/alertas/limpiar/${modo}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  atenderTodasAlertas(): Observable<any> {
    return this.http.patch(
      `${this.BASE_URL}/alertas/atender-todas`,
      {},
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // IOT
  getDispositivos(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/iot/dispositivos`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  crearDispositivo(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/iot/dispositivos`, datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  actualizarDispositivo(id: number, datos: any): Observable<any> {
    return this.http.put(
      `${this.BASE_URL}/iot/dispositivos/${id}`, datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  eliminarDispositivo(id: number): Observable<any> {
    return this.http.delete(
      `${this.BASE_URL}/iot/dispositivos/${id}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getLecturas(limite?: number): Observable<any[]> {
    let url = `${this.BASE_URL}/iot/lecturas`;
    if (limite) url += `?limite=${limite}`;
    return this.http.get<any[]>(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getLecturasPorTanque(tanqueId: number): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/iot/lecturas/tanque/${tanqueId}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getEstadoMQTT(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/iot/mqtt/estado`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  simularLectura(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/iot/simular`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // CALIDAD DEL AGUA
  getCalidad(limite?: number): Observable<any[]> {
    let url = `${this.BASE_URL}/calidad`;
    if (limite) url += `?limite=${limite}`;
    return this.http.get<any[]>(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenCalidad(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/calidad/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getCalidadPorZonas(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/calidad/zonas`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getUltimasLecturas(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/calidad/ultimas`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getCalidadPorTanque(tanqueId: number): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/calidad/tanque/${tanqueId}`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  registrarCalidad(datos: any): Observable<any> {
    return this.http.post(
      `${this.BASE_URL}/calidad`,
      datos,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // PREDICCION
  getPrediccionDesabasto(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/prediccion/desabasto`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getPrediccionTendencias(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/prediccion/tendencias`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getPrediccionRiesgo(): Observable<any[]> {
    return this.http.get<any[]>(
      `${this.BASE_URL}/prediccion/riesgo`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getResumenPrediccion(): Observable<any> {
    return this.http.get(
      `${this.BASE_URL}/prediccion/resumen`,
      { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  getComportamientoHidrico(tanqueId?: number): Observable<any> {
    let url = `${this.BASE_URL}/prediccion/comportamiento`;
    if (tanqueId) url += `?tanqueId=${tanqueId}`;
    return this.http.get(
      url, { headers: this.getHeaders() }
    ).pipe(catchError(err => this.handleAuthError(err)));
  }

  // REPORTES
  // Descarga un archivo del backend. Falla con un mensaje claro si el
  // servidor responde con error (antes se guardaba un archivo roto).
  async descargarArchivo(ruta: string, nombre: string): Promise<void> {
    const token = localStorage.getItem('token');
    let res: Response;
    try {
      res = await fetch(`${this.BASE_URL}${ruta}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
    } catch {
      throw new Error('No se pudo conectar con el servidor.');
    }
    if (!res.ok) {
      throw new Error(res.status === 403
        ? 'No tienes permiso para generar este reporte.'
        : `El servidor no pudo generar el reporte (error ${res.status}).`);
    }
    const blob = await res.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = nombre;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async getDatosReporte(tipo: string, desde?: string, hasta?: string): Promise<any> {
    const token = localStorage.getItem('token');
    const q = new URLSearchParams();
    if (desde) q.set('desde', desde);
    if (hasta) q.set('hasta', hasta);
    const res = await fetch(`${this.BASE_URL}/reportes/datos/${tipo}?${q}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) throw new Error(`No se pudo armar el reporte (error ${res.status}).`);
    return res.json();
  }

  descargarReporteTipo(tipo: string, formato: 'pdf' | 'excel', desde?: string, hasta?: string): Promise<void> {
    const q = new URLSearchParams();
    if (desde) q.set('desde', desde);
    if (hasta) q.set('hasta', hasta);
    return this.descargarArchivo(
      `/reportes/${formato}/tipo/${tipo}?${q}`,
      `reporte-${tipo}-aquamonitor.${formato === 'pdf' ? 'pdf' : 'xlsx'}`
    );
  }

  descargarPDFGeneral(): Promise<void> {
    return this.descargarArchivo('/reportes/pdf/general', 'reporte-aquamonitor.pdf');
  }

  descargarExcelGeneral(): Promise<void> {
    return this.descargarArchivo('/reportes/excel/general', 'reporte-aquamonitor.xlsx');
  }

  descargarPDFCalidad(): Promise<void> {
    return this.descargarArchivo('/reportes/pdf/calidad', 'reporte-calidad-agua.pdf');
  }

  descargarExcelAlertas(): Promise<void> {
    return this.descargarArchivo('/reportes/excel/alertas', 'alertas-aquamonitor.xlsx');
  }

  private handleError(error: any): Observable<never> {
    console.error('Error en API:', error);
    return throwError(() => error);
  }

  private handleAuthError(error: any): Observable<never> {
    if (error.status === 401) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return throwError(() => error);
  }
}