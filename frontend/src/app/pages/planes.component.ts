import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  Injector,
  OnInit,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorDeApi } from '../core/establecimientos.service';
import { Plan, PlanesService } from '../core/planes.service';
import { SessionService } from '../core/session.service';
import { SedesComponent } from './sedes.component';

/** Datos del formulario: precio y duración son campos de texto/número que el backend valida. */
interface FormularioPlan {
  name: string;
  description: string;
  price: number | string | null;
  durationDays: number | string | null;
  benefits: string;
}

const CAMPOS_FORMULARIO = new Set(['name', 'description', 'price', 'durationDays', 'benefits']);

/**
 * «Planes y sedes» (mockup 22, US-10 y US-19): los planes de membresía y las sedes del gimnasio en una sola pantalla.
 * La ruta /sedes redirige aquí. Un 409 por nombre repetido (PLAN_NAME_TAKEN) sale junto al campo «Nombre».
 */
@Component({
  selector: 'app-planes',
  imports: [CurrencyPipe, FormsModule, SedesComponent],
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
    h2 {
      margin: 0;
      font-size: 1.5rem;
      letter-spacing: -0.02em;
    }
    .planes {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: var(--espacio-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .plan {
      display: grid;
      gap: var(--espacio-12);
      align-content: start;
      padding: var(--espacio-4);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .plan.inactivo {
      background: transparent;
      border-style: dashed;
      box-shadow: none;
    }
    .plan-cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-2);
    }
    .plan h3 {
      margin: 0;
      font-size: 1.125rem;
    }
    .precio {
      font-family: var(--fuente-titulo);
      font-size: 1.75rem;
      font-weight: 700;
      line-height: 1;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
    }
    .plan p {
      margin: 0;
    }
    .formulario {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--espacio-3);
    }
    .formulario .ancho,
    .formulario .nf-error-campo {
      grid-column: 1 / -1;
    }
    .formulario:focus-visible {
      outline-offset: 4px;
    }
    .separador {
      margin: var(--espacio-2) 0;
      border: 0;
      border-top: 1px solid var(--borde);
    }
  `,
  template: `
    <section class="nf-pagina" aria-labelledby="titulo-pagina">
      <header>
        <p class="fecha">{{ nombreGimnasio() }}</p>
        <h1 id="titulo-pagina">Planes y sedes</h1>
      </header>

      <section class="seccion" aria-labelledby="titulo-planes">
        <div class="encabezado">
          <div>
            <h2 id="titulo-planes">Planes de membresía</h2>
            <p class="nf-ayuda">Los planes activos aparecen en la página pública del gimnasio.</p>
          </div>
          <button type="button" class="nf-boton" (click)="nuevo($event)">Nuevo plan</button>
        </div>

        @if (formulario(); as f) {
          <form
            #formularioPlan
            class="nf-tarjeta formulario"
            tabindex="-1"
            aria-labelledby="titulo-form-plan"
            (ngSubmit)="guardar()"
            novalidate
          >
            <h3 id="titulo-form-plan" class="ancho">{{ editandoId() === null ? 'Nuevo plan' : 'Editar plan' }}</h3>
            <label class="nf-campo">
              Nombre
              <input class="nf-entrada" name="name" [(ngModel)]="f.name" />
            </label>
            @if (errores()['name']) {
              <p class="nf-error-campo" role="alert">{{ errores()['name'] }}</p>
            }
            <label class="nf-campo">
              Precio (COP)
              <input class="nf-entrada" name="price" type="number" min="0" step="0.01" [(ngModel)]="f.price" />
            </label>
            @if (errores()['price']) {
              <p class="nf-error-campo" role="alert">{{ errores()['price'] }}</p>
            }
            <label class="nf-campo">
              Duración (días)
              <input class="nf-entrada" name="durationDays" type="number" min="1" step="1" [(ngModel)]="f.durationDays" />
            </label>
            @if (errores()['durationDays']) {
              <p class="nf-error-campo" role="alert">{{ errores()['durationDays'] }}</p>
            }
            <label class="nf-campo ancho">
              Descripción
              <textarea class="nf-entrada" name="description" [(ngModel)]="f.description"></textarea>
            </label>
            @if (errores()['description']) {
              <p class="nf-error-campo" role="alert">{{ errores()['description'] }}</p>
            }
            <label class="nf-campo ancho">
              Beneficios
              <textarea class="nf-entrada" name="benefits" [(ngModel)]="f.benefits"></textarea>
              <span class="nf-ayuda">Texto libre, uno por línea (por ejemplo: «Acceso a todas las sedes»).</span>
            </label>
            @if (errores()['benefits']) {
              <p class="nf-error-campo" role="alert">{{ errores()['benefits'] }}</p>
            }
            @if (errorGeneral()) {
              <p class="nf-alerta ancho" role="alert">{{ errorGeneral() }}</p>
            }
            <div class="nf-acciones ancho">
              <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar</button>
              <button type="button" class="nf-boton-sec" (click)="cancelar()">Cancelar</button>
            </div>
          </form>
        }

        @if (error()) {
          <p class="nf-alerta" role="alert">{{ error() }}</p>
        }
        @if (cargando()) {
          <p class="nf-ayuda" role="status">Cargando los planes…</p>
        } @else if (lista().length === 0) {
          <p class="nf-vacio">No hay planes. Crea el primero con «Nuevo plan».</p>
        } @else {
          <ul class="planes">
            @for (p of lista(); track p.id) {
              <li class="plan" [class.inactivo]="!p.active">
                <div class="plan-cabecera">
                  <h3>{{ p.name }}</h3>
                  <span class="nf-insignia" [class.exito]="p.active" [class.alerta]="!p.active">
                    {{ p.active ? 'Activo' : 'Inactivo' }}
                  </span>
                </div>
                <p class="precio">{{ p.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
                <p class="nf-ayuda">
                  {{ p.durationDays }} {{ p.durationDays === 1 ? 'día' : 'días' }}@if (p.description) {
                    · {{ p.description }}
                  }
                </p>
                @if (p.benefits) {
                  <p class="nf-ayuda">{{ p.benefits }}</p>
                }
                <div class="nf-acciones">
                  <button
                    type="button"
                    class="editar nf-boton-sec"
                    [attr.aria-label]="'Editar el plan ' + p.name"
                    (click)="editar(p, $event)"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    class="alternar nf-boton-sec"
                    [attr.aria-label]="(p.active ? 'Desactivar' : 'Activar') + ' el plan ' + p.name"
                    (click)="alternar(p)"
                  >
                    {{ p.active ? 'Desactivar' : 'Activar' }}
                  </button>
                </div>
              </li>
            }
          </ul>
        }
      </section>

      <hr class="separador" />

      <app-sedes />
    </section>
  `
})
export class PlanesComponent implements OnInit {
  private readonly api = inject(PlanesService);
  private readonly sesion = inject(SessionService);
  private readonly injector = inject(Injector);
  private readonly formularioRef = viewChild<ElementRef<HTMLElement>>('formularioPlan');

  protected readonly nombreGimnasio = computed(() => this.sesion.establecimiento()?.name ?? '');
  protected readonly lista = signal<Plan[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly formulario = signal<FormularioPlan | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);

  private disparador: HTMLElement | null = null;

  ngOnInit() {
    this.recargar();
  }

  @HostListener('document:keydown.escape')
  protected alEscape() {
    if (this.formulario() !== null) this.cancelar();
  }

  protected nuevo(evento?: Event) {
    this.abrir(null, { name: '', description: '', price: null, durationDays: null, benefits: '' }, evento);
  }

  protected editar(p: Plan, evento?: Event) {
    this.abrir(
      p.id,
      {
        name: p.name,
        description: p.description ?? '',
        price: p.price,
        durationDays: p.durationDays,
        benefits: p.benefits ?? ''
      },
      evento
    );
  }

  protected cancelar() {
    this.formulario.set(null);
    const destino = this.disparador;
    this.disparador = null;
    if (destino?.isConnected) destino.focus();
  }

  protected guardar() {
    const f = this.formulario();
    if (!f) return;
    const id = this.editandoId();
    // El backend valida; se envía tal cual (vacío → null) para que el mensaje sea el de la API.
    const datos = {
      name: f.name,
      description: f.description,
      price: f.price as number,
      durationDays: f.durationDays as number,
      benefits: f.benefits
    };
    this.guardando.set(true);
    this.errores.set({});
    this.errorGeneral.set(null);
    const peticion = id === null ? this.api.crear(datos) : this.api.editar(id, datos);
    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.cancelar();
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        // 400 y 409 con `field` (PLAN_NAME_TAKEN → name) salen junto a su campo; sin campo, en la alerta del formulario.
        const cuerpo = e.error as { field?: string } | null;
        const campo = cuerpo?.field && CAMPOS_FORMULARIO.has(cuerpo.field) ? cuerpo.field : null;
        const { mensaje } = errorDeApi(e);
        if (campo) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }

  protected alternar(p: Plan) {
    this.error.set(null);
    this.api.activar(p.id, !p.active).subscribe({
      next: () => this.recargar(),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  private abrir(id: number | null, datos: FormularioPlan, evento?: Event) {
    this.disparador = (evento?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.editandoId.set(id);
    this.errores.set({});
    this.errorGeneral.set(null);
    this.formulario.set(datos);
    afterNextRender(() => this.formularioRef()?.nativeElement.focus(), { injector: this.injector });
  }

  private recargar() {
    this.cargando.set(this.lista().length === 0);
    this.api.listar().subscribe({
      next: (datos) => {
        this.lista.set(datos);
        this.error.set(null);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el listado.');
        this.cargando.set(false);
      }
    });
  }
}
