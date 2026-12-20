import { ChangeDetectorRef, Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../shared/services/api';
import { WebsocketService } from '../../shared/services/websocket';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class Login {

  email = '';
  password = '';
  mostrarPassword = false;
  cargando = false;
  error = '';

  constructor(
    private router: Router,
    private apiService: ApiService,
    private wsService: WebsocketService,
    private cdr: ChangeDetectorRef,
  ) {}

  togglePassword(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  iniciarSesion(): void {
    this.error = '';

    if (!this.email || !this.password) {
      this.error = 'Por favor completa todos los campos.';
      return;
    }

    this.cargando = true;

    this.apiService.login(this.email, this.password).subscribe({
      next: (res) => {
        // Conectar WebSocket despues del login
        this.wsService.conectar();
        this.router.navigate(['/dashboard']);
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.error = err.status === 0
          ? 'No se pudo conectar con el servidor.'
          : (err.error?.message || 'Correo o contrasena incorrectos.');
        this.cargando = false;
        // La app no usa zone.js: hay que avisar a Angular que repinte
        this.cdr.markForCheck();
      }
    });
  }

  irARegistro(): void {
    this.router.navigate(['/registro']);
  }
}