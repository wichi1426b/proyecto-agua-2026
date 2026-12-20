import { Component } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Sidebar } from './shared/sidebar/sidebar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule, Sidebar],
  templateUrl: './app.html',
  styleUrls: ['./app.css']
})
export class AppComponent {
  title = 'AquaMonitor';

  constructor(public router: Router) {}

  mostrarSidebar(): boolean {
    const rutasSinSidebar = ['/login', '/registro'];
    return !rutasSinSidebar.includes(this.router.url);
  }
}