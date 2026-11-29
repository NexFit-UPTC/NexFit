import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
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
import { DatosSede, Sede, SedesService } from '../core/sedes.service';

const PAIS_POR_DEFECTO = 'Colombia';
const CAMPOS_FORMULARIO = new Set([
  'name',
  'addressLine1',
  'addressLine2',
  'city',
  'department',
  'country',
  'postalCode',
  'phone',
  'schedule'
]);

function vacia(): DatosSede {
  return {
    name: '',
    phone: '',
    schedule: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    department: '',
    postalCode: '',
    country: PAIS_POR_DEFECTO
  };
}

/**
 * Sedes del gimnasio: sección de la pantalla «Planes y sedes» (mockup 22, US-10). Se embebe en /planes; la ruta
 * /sedes redirige allí. Un 409 por nombre repetido (BRANCH_NAME_TAKEN) sale junto al campo «Nombre».
 */
@Component({
  selector: 'app-sedes',
  imports: [FormsModule],
  styles: `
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
    td small {
      display: block;
      color: var(--texto-suave);
    }
  `,
  template: `
    <section class="seccion" aria-labelledby="titulo-sedes">
      <div class="encabezado">
        <h2 id="titulo-sedes">Sedes</h2>
        <button type="button" class="nf-boton" (click)="nueva($event)">Nueva sede</button>
      </div>

      @if (formulario(); as f) {
        <form
          #formularioSede
          class="nf-tarjeta formulario"
          tabindex="-1"
          aria-labelledby="titulo-form-sede"
          (ngSubmit)="guardar()"
          novalidate
        >
          <h3 id="titulo-form-sede" class="ancho">{{ editandoId() === null ? 'Nueva sede' : 'Editar sede' }}</h3>
          <label class="nf-campo">
            Nombre
            <input class="nf-entrada" name="name" [(ngModel)]="f.name" />
          </label>
          @if (errores()['name']) {
            <p class="nf-error-campo" role="alert">{{ errores()['name'] }}</p>
          }
          <label class="nf-campo">
            Dirección
            <input class="nf-entrada" name="addressLine1" [(ngModel)]="f.addressLine1" />
          </label>
          @if (errores()['addressLine1']) {
            <p class="nf-error-campo" role="alert">{{ errores()['addressLine1'] }}</p>
          }
          <label class="nf-campo">
            Complemento de la dirección
            <input class="nf-entrada" name="addressLine2" [(ngModel)]="f.addressLine2" />
          </label>
          @if (errores()['addressLine2']) {
            <p class="nf-error-campo" role="alert">{{ errores()['addressLine2'] }}</p>
          }
          <label class="nf-campo">
            Ciudad
            <input class="nf-entrada" name="city" [(ngModel)]="f.city" />
          </label>
          @if (errores()['city']) {
            <p class="nf-error-campo" role="alert">{{ errores()['city'] }}</p>
          }
          <label class="nf-campo">
            Departamento
            <input class="nf-entrada" name="department" [(ngModel)]="f.department" />
          </label>
          @if (errores()['department']) {
            <p class="nf-error-campo" role="alert">{{ errores()['department'] }}</p>
          }
          <label class="nf-campo">
            País
            <input class="nf-entrada" name="country" [(ngModel)]="f.country" />
          </label>
          @if (errores()['country']) {
            <p class="nf-error-campo" role="alert">{{ errores()['country'] }}</p>
          }
          <label class="nf-campo">
            Código postal
            <input class="nf-entrada" name="postalCode" [(ngModel)]="f.postalCode" />
          </label>
          @if (errores()['postalCode']) {
            <p class="nf-error-campo" role="alert">{{ errores()['postalCode'] }}</p>
          }
          <label class="nf-campo">
            Teléfono
            <input class="nf-entrada" name="phone" [(ngModel)]="f.phone" />
          </label>
          @if (errores()['phone']) {
            <p class="nf-error-campo" role="alert">{{ errores()['phone'] }}</p>
          }
          <label class="nf-campo ancho">
            Horario
            <textarea class="nf-entrada" name="schedule" [(ngModel)]="f.schedule"></textarea>
          </label>
          @if (errores()['schedule']) {
            <p class="nf-error-campo" role="alert">{{ errores()['schedule'] }}</p>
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
        <p class="nf-ayuda" role="status">Cargando las sedes…</p>
      } @else if (lista().length === 0) {
        <p class="nf-vacio">No hay sedes. Crea la primera con «Nueva sede».</p>
      } @else {
        <div class="nf-tabla-envoltorio">
          <table class="nf-tabla">
            <caption class="solo-lectores">Sedes del gimnasio</caption>
            <thead>
              <tr>
                <th scope="col">Sede</th>
                <th scope="col">Dirección</th>
                <th scope="col">Horario</th>
                <th scope="col">Teléfono</th>
                <th scope="col">Estado</th>
                <th scope="col"><span class="solo-lectores">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (s of lista(); track s.id) {
                <tr>
                  <td>
                    <strong>{{ s.name }}</strong>
                  </td>
                  <td>
                    {{ s.addressLine1 }}
                    <small>{{ s.city }}, {{ s.department }}</small>
                  </td>
                  <td>{{ s.schedule || '—' }}</td>
                  <td>{{ s.phone || '—' }}</td>
                  <td>
                    <span class="nf-insignia" [class.exito]="s.active" [class.alerta]="!s.active">
                      {{ s.active ? 'Activa' : 'Inactiva' }}
                    </span>
                  </td>
                  <td class="nf-acciones-celda">
                    <button
                      type="button"
                      class="editar nf-boton-sec"
                      [attr.aria-label]="'Editar la sede ' + s.name"
                      (click)="editar(s, $event)"
                    >
                      Editar
                    </button>
                    <button type="button" class="alternar nf-boton-sec" [attr.aria-label]="(s.active ? 'Desactivar' : 'Activar') + ' la sede ' + s.name" (click)="alternar(s)">
                      {{ s.active ? 'Desactivar' : 'Activar' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `
})
export class SedesComponent implements OnInit {
  private readonly api = inject(SedesService);
  private readonly injector = inject(Injector);
  private readonly formularioRef = viewChild<ElementRef<HTMLElement>>('formularioSede');

  protected readonly lista = signal<Sede[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly formulario = signal<DatosSede | null>(null);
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

  protected nueva(evento?: Event) {
    this.abrir(null, vacia(), evento);
  }

  protected editar(s: Sede, evento?: Event) {
    this.abrir(
      s.id,
      {
        name: s.name,
        phone: s.phone ?? '',
        schedule: s.schedule ?? '',
        addressLine1: s.addressLine1,
        addressLine2: s.addressLine2 ?? '',
        city: s.city,
        department: s.department,
        postalCode: s.postalCode ?? '',
        country: s.country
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
    const datos = this.formulario();
    if (!datos) return;
    const id = this.editandoId();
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
        // 400 y 409 con `field` (BRANCH_NAME_TAKEN → name) salen junto a su campo; sin campo, en la alerta del formulario.
        const cuerpo = e.error as { field?: string } | null;
        const campo = cuerpo?.field && CAMPOS_FORMULARIO.has(cuerpo.field) ? cuerpo.field : null;
        const { mensaje } = errorDeApi(e);
        if (campo) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }

  protected alternar(s: Sede) {
    this.error.set(null);
    this.api.activar(s.id, !s.active).subscribe({
      next: () => this.recargar(),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  private abrir(id: number | null, datos: DatosSede, evento?: Event) {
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
