import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DetalleGimnasio, GimnasiosService, PaginaGimnasios } from '../core/gimnasios.service';

const TAMANO_PAGINA = 12;

/**
 * Directorio de gimnasios (NEX-100), compartido por la página pública y por el Inicio del Cliente sin gimnasio.
 * Búsqueda y filtro por ciudad en el front sobre la página cargada (el API público no recibe búsqueda).
 * - `publico`: cada tarjeta lleva «Ver detalle» e «Ingresar al gimnasio».
 * - `afiliacion`: para quien ya tiene sesión pero ningún gimnasio; cada tarjeta despliega sus planes y sedes
 *   sin salir de la pantalla (no hay nada que «ingresar» todavía).
 */
@Component({
  selector: 'app-directorio-gimnasios',
  imports: [RouterLink, CurrencyPipe],
  styles: `
    :host {
      display: grid;
      gap: var(--espacio-3);
    }
    .filtros {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-3);
    }
    .buscador {
      flex: 1 1 280px;
      max-width: 420px;
    }
    .ciudades {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
    }
    .chip {
      min-height: 44px;
      padding: 0 16px;
      font: inherit;
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: 999px;
      cursor: pointer;
    }
    .chip:hover {
      border-color: var(--texto);
    }
    .chip.activo {
      color: var(--fondo);
      background: var(--texto);
      border-color: var(--texto);
    }
    .rejilla {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
      gap: var(--espacio-4);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .gimnasio {
      display: grid;
      align-content: space-between;
      gap: var(--espacio-3);
    }
    .cabeza {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .cabeza h3 {
      margin: 0;
      font-size: 1.25rem;
    }
    .iniciales {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 48px;
      height: 48px;
      font-family: var(--fuente-titulo);
      font-weight: 700;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: var(--radio);
    }
    .sedes,
    .detalle ul {
      display: grid;
      gap: var(--espacio-1);
      margin: 0;
      padding: 0;
      list-style: none;
      color: var(--texto-suave);
    }
    .detalle {
      display: grid;
      gap: var(--espacio-2);
      padding-top: var(--espacio-3);
      border-top: 1px solid var(--borde);
    }
    .detalle h4 {
      margin: 0;
      font-size: 1rem;
    }
    .detalle p {
      margin: 0;
    }
    .acciones-tarjeta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2);
    }
    .acciones-tarjeta button,
    .acciones-tarjeta a {
      min-height: 48px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
    }
    .paginacion {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-3);
      align-items: center;
      justify-content: flex-end;
    }
    .reintentar {
      margin-left: var(--espacio-2);
    }
    .sr-solo {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
  template: `
    @if (error()) {
      <p class="nf-alerta" role="alert">
        No se pudieron cargar los gimnasios.
        <button type="button" class="nf-boton-sec reintentar" (click)="cargar()">Reintentar</button>
      </p>
    } @else if (cargando()) {
      <p class="nf-ayuda" role="status">Cargando gimnasios…</p>
    } @else if (pagina(); as p) {
      @if (p.content.length === 0) {
        <p class="nf-vacio">Aún no hay gimnasios disponibles.</p>
      } @else {
        <div class="filtros">
          <label class="buscador">
            <span class="sr-solo">Buscar gimnasio o ciudad</span>
            <input
              class="nf-entrada"
              type="search"
              placeholder="Buscar por nombre o ciudad"
              [value]="busqueda()"
              (input)="escribirBusqueda($any($event.target).value)"
            />
          </label>
          <div class="ciudades" role="group" aria-label="Filtrar por ciudad">
            <button type="button" class="chip" [class.activo]="ciudad() === null" [attr.aria-pressed]="ciudad() === null" (click)="elegirCiudad(null)">
              Todas
            </button>
            @for (c of ciudades(); track c) {
              <button type="button" class="chip" [class.activo]="ciudad() === c" [attr.aria-pressed]="ciudad() === c" (click)="elegirCiudad(c)">
                {{ c }}
              </button>
            }
          </div>
        </div>

        @if (visibles().length === 0) {
          <p class="nf-vacio">Ningún gimnasio de esta página coincide con tu búsqueda.</p>
        } @else {
          <ul class="rejilla">
            @for (g of visibles(); track g.id) {
              <li class="nf-tarjeta gimnasio">
                <div class="cabeza">
                  <span class="iniciales" aria-hidden="true">{{ iniciales(g.name) }}</span>
                  <h3>{{ g.name }}</h3>
                </div>
                @if (g.branches.length === 0) {
                  <p class="nf-ayuda">Sin sedes activas.</p>
                } @else {
                  <ul class="sedes">
                    @for (s of g.branches; track $index) {
                      <li>{{ s.name }} · {{ s.city }}</li>
                    }
                  </ul>
                }
                @if (modo() === 'afiliacion') {
                  <div class="acciones-tarjeta">
                    <button
                      type="button"
                      class="nf-boton-sec"
                      [attr.aria-expanded]="abierto() === g.id"
                      [attr.aria-controls]="'detalle-' + g.id"
                      (click)="alternar(g.id)"
                    >
                      {{ abierto() === g.id ? 'Ocultar planes y sedes' : 'Ver planes y sedes' }}
                    </button>
                  </div>
                  @if (abierto() === g.id) {
                    <div class="detalle" [id]="'detalle-' + g.id">
                      @if (detalleDe(g.id); as d) {
                        <h4>Planes</h4>
                        @if (d.plans.length === 0) {
                          <p class="nf-ayuda">Este gimnasio no tiene planes activos.</p>
                        } @else {
                          <ul>
                            @for (pl of d.plans; track $index) {
                              <li>
                                <strong>{{ pl.name }}</strong> · {{ pl.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }} ·
                                {{ pl.durationDays }} {{ pl.durationDays === 1 ? 'día' : 'días' }}
                              </li>
                            }
                          </ul>
                        }
                        <h4>Sedes</h4>
                        <ul>
                          @for (s of d.branches; track $index) {
                            <li>
                              <strong>{{ s.name }}</strong> · {{ s.addressLine1 }}@if (s.addressLine2) {, {{ s.addressLine2 }}}, {{ s.city }}
                            </li>
                          }
                        </ul>
                        <p class="nf-ayuda">El pago se hace en recepción, en la sede.</p>
                      } @else if (detalleConError() === g.id) {
                        <p class="nf-alerta" role="alert">No se pudieron cargar los planes. Inténtalo de nuevo.</p>
                      } @else {
                        <p class="nf-ayuda" role="status">Cargando planes y sedes…</p>
                      }
                    </div>
                  }
                } @else {
                  <div class="acciones-tarjeta">
                    <a class="nf-boton-sec" [routerLink]="['/gimnasios', g.id]">Ver detalle</a>
                    <a class="nf-boton" routerLink="/login" [queryParams]="{ gimnasio: g.id }">Ingresar al gimnasio</a>
                  </div>
                }
              </li>
            }
          </ul>
        }

        @if (p.totalPages > 1) {
          <div class="paginacion">
            <span class="nf-ayuda">Página {{ p.page + 1 }} de {{ p.totalPages }}</span>
            <button type="button" class="nf-boton-sec anterior" [disabled]="p.page === 0" (click)="irA(p.page - 1)">Anterior</button>
            <button type="button" class="nf-boton-sec siguiente" [disabled]="p.page + 1 >= p.totalPages" (click)="irA(p.page + 1)">
              Siguiente
            </button>
          </div>
        }
      }
    }
  `
})
export class DirectorioGimnasiosComponent implements OnInit {
  private readonly gimnasios = inject(GimnasiosService);

  readonly modo = input<'publico' | 'afiliacion'>('publico');

  protected readonly pagina = signal<PaginaGimnasios | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  private paginaActual = 0;

  protected readonly busqueda = signal('');
  protected readonly ciudad = signal<string | null>(null);

  protected readonly abierto = signal<number | null>(null);
  private readonly detalles = signal<Record<number, DetalleGimnasio>>({});
  protected readonly detalleConError = signal<number | null>(null);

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

  ngOnInit(): void {
    this.cargar();
  }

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

  protected detalleDe(id: number): DetalleGimnasio | null {
    return this.detalles()[id] ?? null;
  }

  /** Despliega o pliega los planes y sedes de un gimnasio; el detalle se pide una sola vez. */
  protected alternar(id: number): void {
    if (this.abierto() === id) {
      this.abierto.set(null);
      return;
    }
    this.abierto.set(id);
    this.detalleConError.set(null);
    if (this.detalles()[id]) return;
    this.gimnasios.detalle(id).subscribe({
      next: (d) => this.detalles.update((m) => ({ ...m, [id]: d })),
      error: () => this.detalleConError.set(id)
    });
  }
}
