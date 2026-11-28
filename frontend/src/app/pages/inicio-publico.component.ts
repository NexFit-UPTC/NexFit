import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { destinoPorRol } from '../core/destino-por-rol';
import { GimnasiosService, PaginaGimnasios } from '../core/gimnasios.service';
import { SessionService } from '../core/session.service';
import { MarcaComponent } from '../layout/marca.component';

const TAMANO_PAGINA = 12;

/** Pantalla principal pública (NEX-100): gimnasios activos, sin pedir sesión. */
@Component({
  selector: 'app-inicio-publico',
  imports: [RouterLink, MarcaComponent],
  templateUrl: './inicio-publico.component.html',
  styleUrl: './inicio-publico.component.css'
})

export class InicioPublicoComponent implements OnInit {
  private readonly gimnasios = inject(GimnasiosService);
  private readonly router = inject(Router);
  private readonly sesion = inject(SessionService);

  protected readonly pagina = signal<PaginaGimnasios | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  private paginaActual = 0;

  /** Filtros del directorio: se aplican en el front sobre la página cargada (el API público no recibe búsqueda). */
  protected readonly busqueda = signal('');
  protected readonly ciudad = signal<string | null>(null);

  protected readonly ciudades = computed(() => {
    const todas = (this.pagina()?.content ?? []).flatMap((g) => g.branches.map((s) => s.city));
    return [...new Set(todas)].sort((a, b) => a.localeCompare(b, 'es'));
  });

  protected readonly visibles = computed(() => {
    const q = this.busqueda().trim().toLocaleLowerCase('es');
    const ciudad = this.ciudad();
    return (this.pagina()?.content ?? []).filter(
      (g) =>
        (!ciudad || g.branches.some((s) => s.city === ciudad)) &&
        (!q || g.name.toLocaleLowerCase('es').includes(q) || g.branches.some((s) => s.city.toLocaleLowerCase('es').includes(q)))
    );
  });

  protected readonly roles = [
    { nombre: 'Cliente', texto: 'Registra tu entrada, reserva clases, sigue tus rutinas y mira tu progreso.' },
    { nombre: 'Entrenador', texto: 'Tus alumnos, sus rutinas activas y la última vez que entrenaron.' },
    { nombre: 'Recepción', texto: 'Entradas del día, afiliaciones, planes y pagos en el mostrador.' },
    { nombre: 'Administración', texto: 'Panel del gimnasio, personal y roles, clases, equipos, planes y sedes.' },
    { nombre: 'Plataforma', texto: 'Gimnasios, administradores y auditoría de toda la plataforma.' }
  ];

  protected iniciales(nombre: string): string {
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  protected escribirBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }

  protected elegirCiudad(ciudad: string | null): void {
    this.ciudad.set(ciudad);
  }

  constructor() {
    // /api/me puede responder después de pintar: quien resulta tener sesión va a su pantalla.
    effect(() => {
      if (this.sesion.estado() === 'activa') {
        this.router.navigateByUrl('/' + destinoPorRol(this.sesion), { replaceUrl: true });
      }
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected irA(pagina: number): void {
    this.paginaActual = Math.max(pagina, 0);
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.gimnasios.listar(this.paginaActual, TAMANO_PAGINA).subscribe({
      next: (p) => {
        this.pagina.set(p);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
  }
}
