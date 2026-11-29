import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Alumno, AsignacionesService } from '../core/asignaciones.service';
import { Clase, ClasesService } from '../core/clases.service';
import { errorDeApi } from '../core/establecimientos.service';

type Filtro = 'todos' | 'con-rutina' | 'sin-rutina' | 'ausentes';

const ZONA = 'America/Bogota';
const DIA_MS = 86_400_000;
/** Días sin entrar a partir de los cuales el alumno se marca como ausente. */
const DIAS_AUSENTE = 7;

function aMs(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

function hoyEnZona(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
}

function sumarDias(fecha: string, dias: number): string {
  return new Date(aMs(fecha) + dias * DIA_MS).toISOString().slice(0, 10);
}

/**
 * «Mis alumnos» (mockup 13, US-40): el Entrenador ve a quienes tiene asignados, filtra por estado y consulta las
 * clases del día. Filtros y conteos se calculan aquí con lo que ya entrega GET /my-students.
 */
@Component({
  selector: 'app-mis-alumnos',
  imports: [DatePipe, FormsModule, RouterLink],
  styles: `
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .barra {
      display: grid;
      gap: var(--espacio-2);
      margin-bottom: var(--espacio-3);
    }
    .barra input[type='search'] {
      width: 100%;
      min-height: 44px;
      padding: 0 var(--espacio-3);
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      font: inherit;
    }
    .filtros {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .filtros button {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-2);
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      font-weight: 600;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: 999px;
      cursor: pointer;
    }
    .filtros button[aria-pressed='true'] {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .filtros .cuenta {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
    }
    .alumnos {
      display: grid;
      gap: var(--espacio-3);
      margin: 0;
      padding: 0;
      list-style: none;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    }
    .alumno {
      display: grid;
      gap: var(--espacio-2);
      align-content: start;
    }
    .alumno-cabecera {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .alumno-cabecera h2 {
      margin: 0;
      font-size: 1.0625rem;
    }
    .alumno-cabecera a {
      color: var(--texto);
      text-decoration: none;
    }
    .alumno-cabecera a:hover {
      text-decoration: underline;
    }
    .alumno p {
      margin: 0;
    }
    .clases {
      display: grid;
      gap: var(--espacio-12);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .clases li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--espacio-12);
      align-items: baseline;
    }
    .clases .hora {
      font-family: var(--fuente-titulo);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .clases strong,
    .clases .nf-ayuda {
      display: block;
    }
    @media (max-width: 1100px) {
      .cuerpo {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Mis alumnos</h1>
        <a class="nf-boton" routerLink="/rutinas/nueva">Crear rutina</a>
      </div>
      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }
      <div class="cuerpo">
        <div>
          @if (cargando()) {
            <p class="nf-ayuda" role="status">Cargando…</p>
          } @else if (alumnos().length === 0 && !error()) {
            <p class="nf-vacio">Aún no tienes alumnos asignados. Pídele al Administrador o al Staff que te asigne.</p>
          } @else if (alumnos().length > 0) {
            <div class="barra">
              <label class="nf-ayuda" for="buscar-alumno">Buscar alumno</label>
              <input id="buscar-alumno" type="search" placeholder="Nombre del alumno" [(ngModel)]="busqueda" />
              <ul class="filtros" aria-label="Filtrar alumnos">
                @for (f of filtros(); track f.valor) {
                  <li>
                    <button type="button" [attr.aria-pressed]="filtro() === f.valor" (click)="filtro.set(f.valor)">
                      {{ f.etiqueta }} <span class="cuenta">{{ f.cuenta }}</span>
                    </button>
                  </li>
                }
              </ul>
            </div>
            @if (visibles().length === 0) {
              <p class="nf-vacio">Ningún alumno coincide con la búsqueda o el filtro.</p>
            } @else {
              <ul class="alumnos">
                @for (a of visibles(); track a.memberId) {
                  <li class="nf-tarjeta alumno">
                    <div class="alumno-cabecera">
                      <span class="nf-avatar" aria-hidden="true">{{ iniciales(a.name) }}</span>
                      <h2>
                        <a [routerLink]="['/mis-alumnos', a.memberId]">{{ a.name }}</a>
                      </h2>
                    </div>
                    <p class="nf-ayuda">{{ a.age !== null ? a.age + ' años' : 'Edad no registrada' }}</p>
                    <p>
                      <span class="nf-insignia" [class.exito]="a.activeRoutines > 0">
                        {{ a.activeRoutines }} {{ a.activeRoutines === 1 ? 'rutina activa' : 'rutinas activas' }}
                      </span>
                    </p>
                    <p class="nf-ayuda">
                      Última asistencia:
                      {{ a.lastCheckIn ? (a.lastCheckIn | date: 'dd/MM/yyyy') : 'sin asistencias' }}
                    </p>
                    @if (a.emergencyContact; as c) {
                      <p>
                        <strong>Emergencia:</strong> {{ c.fullName }} ({{ c.relationship }})
                        <a [href]="'tel:' + c.phone">{{ c.phone }}</a>
                      </p>
                    } @else {
                      <p class="nf-ayuda">Sin contacto de emergencia.</p>
                    }
                  </li>
                }
              </ul>
            }
          }
        </div>
        <aside class="nf-tarjeta" aria-labelledby="clases-hoy">
          <h2 id="clases-hoy">Clases de hoy</h2>
          @if (cargandoClases()) {
            <p class="nf-ayuda" role="status">Cargando clases…</p>
          } @else if (errorClases()) {
            <p class="nf-alerta" role="alert">{{ errorClases() }}</p>
          } @else if (clases().length === 0) {
            <p class="nf-ayuda">Hoy no hay clases programadas.</p>
          } @else {
            <ul class="clases">
              @for (c of clases(); track c.id) {
                <li>
                  <span class="hora">{{ c.startsAt | date: 'HH:mm' : 'America/Bogota' }}</span>
                  <span>
                    <strong>{{ c.name }}</strong>
                    <span class="nf-ayuda">{{ c.branchName }} · {{ c.confirmedBookings }}/{{ c.capacity }} reservas</span>
                  </span>
                </li>
              }
            </ul>
          }
        </aside>
      </div>
    </section>
  `
})
export class MisAlumnosComponent implements OnInit {
  private readonly api = inject(AsignacionesService);
  private readonly clasesApi = inject(ClasesService);

  protected readonly alumnos = signal<Alumno[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly filtro = signal<Filtro>('todos');
  protected readonly textoBusqueda = signal('');

  protected readonly clases = signal<Clase[]>([]);
  protected readonly cargandoClases = signal(true);
  protected readonly errorClases = signal<string | null>(null);

  private readonly hoy = hoyEnZona();

  protected get busqueda(): string {
    return this.textoBusqueda();
  }
  protected set busqueda(valor: string) {
    this.textoBusqueda.set(valor);
  }

  private esAusente(a: Alumno): boolean {
    return a.lastCheckIn === null || (aMs(this.hoy) - aMs(a.lastCheckIn.slice(0, 10))) / DIA_MS >= DIAS_AUSENTE;
  }

  protected readonly filtros = computed(() => {
    const lista = this.alumnos();
    return [
      { valor: 'todos' as Filtro, etiqueta: 'Todos', cuenta: lista.length },
      { valor: 'con-rutina' as Filtro, etiqueta: 'Con rutina activa', cuenta: lista.filter((a) => a.activeRoutines > 0).length },
      { valor: 'sin-rutina' as Filtro, etiqueta: 'Sin rutina activa', cuenta: lista.filter((a) => a.activeRoutines === 0).length },
      { valor: 'ausentes' as Filtro, etiqueta: `Sin entrar ${DIAS_AUSENTE}+ días`, cuenta: lista.filter((a) => this.esAusente(a)).length }
    ];
  });

  protected readonly visibles = computed(() => {
    const texto = this.textoBusqueda().trim().toLowerCase();
    return this.alumnos().filter((a) => {
      if (texto && !a.name.toLowerCase().includes(texto)) return false;
      switch (this.filtro()) {
        case 'con-rutina':
          return a.activeRoutines > 0;
        case 'sin-rutina':
          return a.activeRoutines === 0;
        case 'ausentes':
          return this.esAusente(a);
        default:
          return true;
      }
    });
  });

  protected iniciales(nombre: string): string {
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  ngOnInit() {
    this.api.misAlumnos().subscribe({
      next: (lista) => {
        this.alumnos.set(lista);
        this.cargando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(errorDeApi(e).mensaje);
        this.cargando.set(false);
      }
    });
    // Clases de hoy del gimnasio (el API no entrega el entrenador de la sesión para filtrar solo las suyas).
    this.clasesApi
      .listar({
        status: 'scheduled',
        from: `${this.hoy}T00:00:00-05:00`,
        to: `${sumarDias(this.hoy, 1)}T00:00:00-05:00`,
        size: 50
      })
      .subscribe({
        next: (p) => {
          this.clases.set([...p.content].sort((x, y) => x.startsAt.localeCompare(y.startsAt)));
          this.cargandoClases.set(false);
        },
        error: (e: HttpErrorResponse) => {
          this.errorClases.set(errorDeApi(e).mensaje);
          this.cargandoClases.set(false);
        }
      });
  }
}
