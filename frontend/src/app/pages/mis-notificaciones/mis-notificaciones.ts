import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../shared/services/api';

@Component({
  selector: 'app-mis-notificaciones',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './mis-notificaciones.html',
  styleUrls: ['./mis-notificaciones.css']
})
export class MisNotificaciones implements OnInit {

  datos: any = null;
  cargando = true;
  trabajando = false;
  error = '';
  aviso = '';

  private readonly tipos: Record<string, string> = {
    no_consumible: 'Agua no consumible',
    precaucion: 'Consumir con precaución',
    recuperada: 'Agua consumible otra vez',
    nivel_critico: 'Nivel crítico de tu tanque',
    nivel_minimo: 'Nivel bajo de tu tanque',
    nivel_recuperado: 'Nivel de tu tanque recuperado',
    solicitud: 'Solicitud recibida',
    aprobada: 'Solicitud validada',
    prueba: 'Correo de prueba',
  };

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    this.apiService.getMisNotificaciones().subscribe({
      next: (d) => { this.datos = d; this.cargando = false; },
      error: () => { this.cargando = false; this.error = 'No se pudo cargar tus notificaciones.'; }
    });
  }

  tipo(t: string): string {
    return this.tipos[t] || t;
  }

  estado(e: string): string {
    return e === 'enviado' ? 'Enviado' : e === 'simulado' ? 'Simulado' : 'Con error';
  }

  cambiar(activo: boolean): void {
    this.ejecutar(this.apiService.guardarMisNotificaciones(activo),
      activo ? 'Recibirás avisos por correo.' : 'Ya no recibirás avisos por correo.');
  }

  probar(): void {
    this.ejecutar(this.apiService.enviarNotificacionPrueba(), 'Listo. Revisa tu correo (y la carpeta de spam).');
  }

  private ejecutar(peticion: any, mensajeOk: string): void {
    this.error = '';
    this.aviso = '';
    this.trabajando = true;
    peticion.subscribe({
      next: (d: any) => { this.datos = d; this.trabajando = false; this.aviso = mensajeOk; },
      error: (err: any) => {
        this.trabajando = false;
        this.error = err.error?.message || 'No se pudo completar la acción.';
      }
    });
  }
}
