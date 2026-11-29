import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuditoriaService, EventoAuditoria, TIPOS_EVENTO } from '../core/auditoria.service';
import { EstablecimientosService, ResumenEstablecimiento } from '../core/establecimientos.service';
import { Eps, EpsService } from '../core/eps.service';
import { CifrasPlataforma, PanelService } from '../core/panel.service';
import { PersonalService } from '../core/personal.service';

type FiltroGimnasios = 'todos' | 'activos' | 'inactivos';

/** Los eventos de plataforma no pertenecen a un gimnasio: se muestran en la zona por defecto de NexFit. */
const ZONA_PLATAFORMA = 'America/Bogota';

/** Nombre en español de la entidad de un evento; lo que no esté aquí se muestra tal cual lo manda el API. */
const ENTIDADES: Record<string, string> = {
  user: 'Usuario',
  organization: 'Gimnasio',
  membership: 'Membresía',
  payment: 'Pago',
  class: 'Clase',
  booking: 'Reserva',
  member: 'Miembro'
};

/**
 * Panel del Master (mockup 23, US-46): cifras de la plataforma, gimnasios, catálogo de EPS y auditoría reciente.
 * El Master no ve clientes ni personal. GET /establishments no trae al Administrador de cada gimnasio, así que la
 * tabla no tiene esa columna: cada fila ofrece «Asignar administrador» (pantalla /administrador).
 */
@Component({
  selector: 'app-panel-plataforma',
  imports: [DecimalPipe, FormsModule, RouterLink],
  styles: `
    .fecha {
      margin: 0;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--texto-suave);
    }
    h1 {
      margin: var(--espacio-1) 0 0;
      font-size: 2.25rem;
      line-height: 1.1;
      letter-spacing: -0.03em;
    }
    h2 {
      margin: 0;
      font-size: 1.25rem;
      letter-spacing: -0.015em;
    }
    .tarjetas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--espacio-3);
    }
    .cifra {
      display: grid;
      gap: var(--espacio-12);
      align-content: start;
      min-width: 0;
      padding: 20px;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .cifra .nombre {
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--texto-suave);
    }
    .cifra .valor {
      font-family: var(--fuente-titulo);
      font-size: 2rem;
      font-weight: 700;
      line-height: 1;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
    }
    .cifra .nota {
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--texto-suave);
    }
    .cifra.oscura {
      color: var(--lateral-texto);
      background: var(--lateral);
      border-color: var(--lateral);
    }
    .cifra.oscura .nombre,
    .cifra.oscura .nota {
      color: var(--lateral-suave);
    }
    .cifra.acento,
    .cifra.acento .nombre,
    .cifra.acento .nota {
      color: var(--sobre-acento);
    }
    .cifra.acento {
      background: var(--acento);
      border-color: var(--acento);
    }
    .seccion {
      display: grid;
      gap: var(--espacio-3);
      min-width: 0;
    }
    .encabezado {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
    }
    .filtros {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--espacio-1);
      margin: 0;
      padding: var(--espacio-1);
      list-style: none;
      background: color-mix(in srgb, var(--texto) 8%, var(--superficie));
      border-radius: var(--radio);
    }
    .filtros button {
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      font-weight: 600;
      color: var(--texto);
      background: transparent;
      border: 0;
      border-radius: 10px;
      cursor: pointer;
    }
    .filtros button[aria-pressed='true'] {
      background: var(--superficie);
      box-shadow: 0 1px 3px rgba(18, 21, 26, 0.18);
    }
    .gimnasio {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .inicial {
      display: inline-grid;
      flex: none;
      place-items: center;
      width: 40px;
      height: 40px;
      font-weight: 700;
      color: var(--lateral-texto);
      background: var(--lateral);
      border-radius: 10px;
    }
    .gimnasio small {
      display: block;
      color: var(--texto-suave);
    }
    td.numero {
      font-variant-numeric: tabular-nums;
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
    }
    .acciones a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      white-space: nowrap;
    }
    .fila {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-4);
      align-items: start;
    }
    .fila > section {
      flex: 1 1 320px;
      min-width: 0;
    }
    .lista {
      display: grid;
      gap: var(--espacio-12);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .lista li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
      min-width: 0;
    }
    .eps {
      max-height: 320px;
      overflow-y: auto;
    }
    .alta,
    .cuenta {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      align-items: flex-end;
    }
    .alta label,
    .cuenta label {
      display: grid;
      flex: 1 1 200px;
      gap: var(--espacio-1);
      font-size: 0.875rem;
      font-weight: 600;
    }
    .alta input,
    .cuenta input {
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .evento strong,
    .evento span {
      display: block;
    }
    .evento span,
    .lista time {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
  `,
  template: `
    <section class="nf-pagina" aria-labelledby="titulo-plataforma">
      <div class="nf-cabecera">
        <header>
          <p class="fecha">Plataforma NexFit. El Master no ve datos de clientes ni del personal.</p>
          <h1 id="titulo-plataforma">Plataforma</h1>
        </header>
        <a class="nf-boton" routerLink="/establecimientos" [queryParams]="{ nuevo: 1 }">Nuevo gimnasio</a>
      </div>

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }

      @if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando la plataforma…</p>
      } @else if (cifras(); as p) {
        <div class="tarjetas">
          <div class="cifra oscura">
            <span class="nombre">Gimnasios</span>
            <span class="valor">{{ p.gyms | number }}</span>
            <span class="nota">Activos en la plataforma</span>
          </div>
          <div class="cifra">
            <span class="nombre">Sedes</span>
            <span class="valor">{{ p.branches | number }}</span>
            <span class="nota">Activas</span>
          </div>
          <div class="cifra">
            <span class="nombre">Clientes</span>
            <span class="valor">{{ p.clients | number }}</span>
            <span class="nota">Con afiliación activa</span>
          </div>
          <div class="cifra acento">
            <span class="nombre">Membresías vigentes</span>
            <span class="valor">{{ p.currentMemberships | number }}</span>
            <span class="nota">Hoy</span>
          </div>
        </div>
      }

      <section class="nf-tarjeta seccion" aria-labelledby="titulo-gimnasios">
        <div class="encabezado">
          <h2 id="titulo-gimnasios">Gimnasios</h2>
          <ul class="filtros" aria-label="Filtrar gimnasios">
            @for (f of filtros(); track f.valor) {
              <li>
                <button type="button" [attr.aria-pressed]="filtro() === f.valor" (click)="filtro.set(f.valor)">
                  {{ f.etiqueta }} {{ f.cuenta }}
                </button>
              </li>
            }
          </ul>
        </div>
        @if (errorGimnasios()) {
          <p class="nf-alerta" role="alert">{{ errorGimnasios() }}</p>
        }
        @if (gimnasios() === null) {
          <p class="nf-ayuda" role="status">Cargando los gimnasios…</p>
        } @else if (visibles().length === 0) {
          <p class="nf-vacio">
            {{ gimnasios()!.length === 0 ? 'Aún no hay gimnasios. Crea el primero con «Nuevo gimnasio».' : 'Ningún gimnasio coincide con el filtro.' }}
          </p>
        } @else {
          <div class="nf-tabla-envoltorio">
            <table class="nf-tabla">
              <caption class="solo-lectores">Gimnasios de la plataforma</caption>
              <thead>
                <tr>
                  <th scope="col">Gimnasio</th>
                  <th scope="col">Sedes</th>
                  <th scope="col">Clientes</th>
                  <th scope="col">Estado</th>
                  <th scope="col"><span class="solo-lectores">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (g of visibles(); track g.id) {
                  <tr>
                    <td>
                      <span class="gimnasio">
                        <span class="inicial" aria-hidden="true">{{ g.name.charAt(0).toUpperCase() }}</span>
                        <span>
                          <strong>{{ g.name }}</strong>
                          <small>{{ g.contactEmail }}</small>
                        </span>
                      </span>
                    </td>
                    <td class="numero">{{ g.branchCount | number }}</td>
                    <td class="numero">{{ g.clientCount | number }}</td>
                    <td>
                      <span class="nf-insignia" [class.exito]="g.active" [class.alerta]="!g.active">
                        {{ g.active ? 'Activo' : 'Inactivo' }}
                      </span>
                    </td>
                    <td>
                      <div class="acciones">
                        <a
                          class="nf-boton-sec"
                          routerLink="/establecimientos"
                          [queryParams]="{ editar: g.id }"
                          [attr.aria-label]="'Gestionar ' + g.name"
                        >
                          Gestionar
                        </a>
                        <a
                          class="nf-boton-sec"
                          routerLink="/administrador"
                          [queryParams]="{ org: g.id }"
                          [attr.aria-label]="'Asignar administrador a ' + g.name"
                        >
                          Asignar administrador
                        </a>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="nf-tarjeta seccion" aria-labelledby="titulo-cuenta">
        <h2 id="titulo-cuenta">Restablecer la contraseña de una cuenta</h2>
        <p class="nf-ayuda">
          Para quien olvidó su clave y no pertenece a ningún gimnasio. Busca la cuenta por su correo exacto.
        </p>
        <form class="cuenta" (ngSubmit)="buscarCuenta()" novalidate>
          <label>
            Correo de la cuenta
            <input type="email" name="correoCuenta" [(ngModel)]="correoCuenta" autocomplete="off" />
          </label>
          <button type="submit" class="nf-boton-sec" [disabled]="buscandoCuenta()">Buscar</button>
        </form>
        @if (errorCuenta()) {
          <p class="nf-error-campo" role="alert">{{ errorCuenta() }}</p>
        }
        @if (cuenta(); as c) {
          <p>
            <strong>{{ c.firstName }} {{ c.lastName }}</strong> · {{ c.email }}
          </p>
          <div>
            <button type="button" class="nf-boton" [disabled]="restableciendo()" (click)="restablecerCuenta(c.id)">
              Generar contraseña temporal
            </button>
          </div>
        }
        @if (claveTemporal(); as clave) {
          <p class="nf-ayuda" role="status">
            Contraseña temporal (se muestra una sola vez, vale 72 horas y se cambia al entrar):
            <strong>{{ clave }}</strong>
          </p>
        }
      </section>

      <div class="fila">
        <section class="nf-tarjeta seccion" aria-labelledby="titulo-eps">
          <div class="encabezado">
            <h2 id="titulo-eps">Catálogo de EPS</h2>
            <a class="nf-boton-sec" routerLink="/eps">Administrar</a>
          </div>
          <form class="alta" (ngSubmit)="agregarEps()" novalidate>
            <label>
              Nueva EPS
              <input
                name="nuevaEps"
                [(ngModel)]="nuevaEps"
                maxlength="150"
                autocomplete="off"
                [attr.aria-invalid]="errorEps() ? 'true' : null"
                [attr.aria-describedby]="errorEps() ? 'error-eps' : null"
              />
            </label>
            <button type="submit" class="nf-boton" [disabled]="guardandoEps()">Agregar</button>
          </form>
          @if (errorEps()) {
            <p id="error-eps" class="nf-error-campo" role="alert">{{ errorEps() }}</p>
          }
          @if (eps() === null) {
            <p class="nf-ayuda" role="status">Cargando el catálogo…</p>
          } @else if (eps()!.length === 0) {
            <p class="nf-vacio">El catálogo está vacío. Agrega la primera EPS.</p>
          } @else {
            <ul class="lista eps" tabindex="0" aria-label="EPS del catálogo">
              @for (e of eps()!; track e.id) {
                <li>
                  <span>{{ e.name }}</span>
                  <span class="nf-insignia" [class.exito]="e.active">{{ e.active ? 'Activa' : 'Inactiva' }}</span>
                </li>
              }
            </ul>
          }
        </section>

        <section class="nf-tarjeta seccion" aria-labelledby="titulo-auditoria">
          <div class="encabezado">
            <h2 id="titulo-auditoria">Auditoría reciente</h2>
            <a class="nf-boton-sec" routerLink="/auditoria">Ver todo</a>
          </div>
          @if (eventos() === null) {
            <p class="nf-ayuda" role="status">Cargando los eventos…</p>
          } @else if (eventos()!.length === 0) {
            <p class="nf-vacio">Todavía no hay eventos de auditoría.</p>
          } @else {
            <ul class="lista">
              @for (e of eventos()!; track e.id) {
                <li>
                  <span class="evento">
                    <strong>{{ tipo(e.eventType) }}</strong>
                    <span>{{ detalle(e) }}</span>
                  </span>
                  <time [attr.datetime]="e.occurredAt">{{ fecha(e.occurredAt) }}</time>
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </section>
  `
})
export class PanelPlataformaComponent implements OnInit {
  private readonly panel = inject(PanelService);
  private readonly establecimientos = inject(EstablecimientosService);
  private readonly epsApi = inject(EpsService);
  private readonly auditoria = inject(AuditoriaService);
  private readonly personal = inject(PersonalService);

  protected readonly cifras = signal<CifrasPlataforma | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly gimnasios = signal<ResumenEstablecimiento[] | null>(null);
  protected readonly errorGimnasios = signal<string | null>(null);
  protected readonly filtro = signal<FiltroGimnasios>('todos');

  protected readonly eps = signal<Eps[] | null>(null);
  protected nuevaEps = '';
  protected readonly errorEps = signal<string | null>(null);
  protected readonly guardandoEps = signal(false);

  protected correoCuenta = '';
  protected readonly cuenta = signal<{ id: number; firstName: string; lastName: string; email: string } | null>(null);
  protected readonly errorCuenta = signal<string | null>(null);
  protected readonly buscandoCuenta = signal(false);
  protected readonly restableciendo = signal(false);
  protected readonly claveTemporal = signal<string | null>(null);

  protected readonly eventos = signal<EventoAuditoria[] | null>(null);

  protected readonly filtros = computed(() => {
    const todos = this.gimnasios() ?? [];
    const activos = todos.filter((g) => g.active).length;
    return [
      { valor: 'todos' as const, etiqueta: 'Todos', cuenta: todos.length },
      { valor: 'activos' as const, etiqueta: 'Activos', cuenta: activos },
      { valor: 'inactivos' as const, etiqueta: 'Inactivos', cuenta: todos.length - activos }
    ];
  });
  protected readonly visibles = computed(() => {
    const todos = this.gimnasios() ?? [];
    switch (this.filtro()) {
      case 'activos':
        return todos.filter((g) => g.active);
      case 'inactivos':
        return todos.filter((g) => !g.active);
      default:
        return todos;
    }
  });

  ngOnInit(): void {
    this.panel.plataforma().subscribe({
      next: (c) => {
        this.cifras.set(c);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las cifras de la plataforma.');
        this.cargando.set(false);
      }
    });
    this.establecimientos.listar().subscribe({
      next: (lista) => this.gimnasios.set(lista),
      error: () => {
        this.gimnasios.set([]);
        this.errorGimnasios.set('No se pudieron cargar los gimnasios.');
      }
    });
    this.cargarEps();
    this.auditoria.buscar({}, 0, 5).subscribe({
      next: (p) => this.eventos.set(p.content),
      error: () => this.eventos.set([])
    });
  }

  private cargarEps(): void {
    this.epsApi.listar(true).subscribe({
      next: (lista) => this.eps.set(lista),
      error: () => {
        this.eps.set([]);
        this.errorEps.set('No se pudo cargar el catálogo de EPS.');
      }
    });
  }

  protected agregarEps(): void {
    const nombre = this.nuevaEps.trim();
    if (!nombre) {
      this.errorEps.set('Escribe el nombre de la EPS.');
      return;
    }
    this.errorEps.set(null);
    this.guardandoEps.set(true);
    this.epsApi.crear(nombre).subscribe({
      next: (creada) => {
        this.eps.update((lista) => [...(lista ?? []), creada].sort((a, b) => a.name.localeCompare(b.name, 'es')));
        this.nuevaEps = '';
        this.guardandoEps.set(false);
      },
      error: (e: HttpErrorResponse) => {
        // El formulario tiene un solo campo: el 409 (HEALTH_INSURER_NAME_TAKEN) y los 400 salen junto a él.
        const cuerpo = e.error as { message?: string } | null;
        this.errorEps.set(cuerpo?.message ?? 'No se pudo agregar la EPS. Inténtalo de nuevo.');
        this.guardandoEps.set(false);
      }
    });
  }

  protected buscarCuenta(): void {
    const correo = this.correoCuenta.trim();
    this.cuenta.set(null);
    this.claveTemporal.set(null);
    if (!correo) {
      this.errorCuenta.set('Escribe el correo de la cuenta.');
      return;
    }
    this.errorCuenta.set(null);
    this.buscandoCuenta.set(true);
    this.personal.buscarCuenta(correo).subscribe({
      next: (c) => {
        this.cuenta.set(c);
        this.buscandoCuenta.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorCuenta.set(e.status === 404 ? 'No hay una cuenta con ese correo.' : 'No se pudo buscar la cuenta.');
        this.buscandoCuenta.set(false);
      }
    });
  }

  protected restablecerCuenta(userId: number): void {
    this.restableciendo.set(true);
    this.personal.restablecerContrasena(userId).subscribe({
      next: (r) => {
        this.claveTemporal.set(r.temporaryPassword);
        this.restableciendo.set(false);
      },
      error: () => {
        this.errorCuenta.set('No se pudo restablecer la contraseña. Inténtalo de nuevo.');
        this.restableciendo.set(false);
      }
    });
  }

  protected tipo(tipo: string): string {
    return TIPOS_EVENTO[tipo] ?? tipo;
  }

  /** La auditoría trae `actorUserId`, no el nombre: se muestra el número, sin consultar a otras personas. */
  protected detalle(e: EventoAuditoria): string {
    const actor = e.actorUserId ? `usuario n.º ${e.actorUserId}` : 'sistema';
    const nombre = e.entityType ? (ENTIDADES[e.entityType] ?? e.entityType) : null;
    // Si la entidad es la propia persona que actúa (p. ej. un inicio de sesión), no se repite.
    const esElActor = e.entityType === 'user' && e.entityId === e.actorUserId;
    if (!nombre || esElActor) return actor;
    return `${nombre} n.º ${e.entityId ?? '—'} · ${actor}`;
  }

  protected fecha(iso: string): string {
    return new Intl.DateTimeFormat('es-CO', {
      timeZone: ZONA_PLATAFORMA,
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date(iso));
  }
}
