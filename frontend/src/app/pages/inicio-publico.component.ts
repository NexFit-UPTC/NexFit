import { Component, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { destinoPorRol } from '../core/destino-por-rol';
import { FOTOS_PORTADA } from '../core/imagenes';
import { CarruselFotosComponent } from '../layout/carrusel-fotos.component';
import { SessionService } from '../core/session.service';
import { MarcaComponent } from '../layout/marca.component';
import { DirectorioGimnasiosComponent } from './directorio-gimnasios.component';

/** Pantalla principal pública (NEX-100): gimnasios activos, sin pedir sesión. */
@Component({
  selector: 'app-inicio-publico',
  imports: [RouterLink, MarcaComponent, DirectorioGimnasiosComponent, CarruselFotosComponent],
  templateUrl: './inicio-publico.component.html',
  styleUrl: './inicio-publico.component.css'
})

export class InicioPublicoComponent {
  private readonly router = inject(Router);
  private readonly sesion = inject(SessionService);

  /** Fotos reales que rotan en la portada (NEX-162). */
  protected readonly fotosPortada = FOTOS_PORTADA;

  protected readonly roles = [
    { nombre: 'Cliente', texto: 'Registra tu entrada, reserva clases, sigue tus rutinas y mira tu progreso.' },
    { nombre: 'Entrenador', texto: 'Tus alumnos, sus rutinas activas y la última vez que entrenaron.' },
    { nombre: 'Recepción', texto: 'Entradas del día, afiliaciones, planes y pagos en el mostrador.' },
    { nombre: 'Administración', texto: 'Panel del gimnasio, personal y roles, clases, equipos, planes y sedes.' },
    { nombre: 'Plataforma', texto: 'Gimnasios, administradores y auditoría de toda la plataforma.' }
  ];

  constructor() {
    // /api/me puede responder después de pintar: quien resulta tener sesión va a su pantalla.
    effect(() => {
      if (this.sesion.estado() === 'activa') {
        this.router.navigateByUrl('/' + destinoPorRol(this.sesion), { replaceUrl: true });
      }
    });
  }
}
