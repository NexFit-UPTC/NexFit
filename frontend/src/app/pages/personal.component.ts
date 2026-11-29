import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, HostListener, inject, Injector, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorDeApi, TipoDocumento } from '../core/establecimientos.service';
import { iniciales } from '../core/fechas-gimnasio';
import { Pagina, TAMANO_MAXIMO } from '../core/pagina';
import { SessionService } from '../core/session.service';
import { PaginacionComponent } from '../layout/paginacion.component';
import {
  CambiosPersonal,
  DatosPersonal,
  Personal,
  PersonalService,
  ResultadoPersonal
} from '../core/personal.service';

const ETIQUETAS: Record<string, string> = {
  admin: 'Administrador',
  staff: 'Recepción',
  trainer: 'Entrenador',
  client: 'Cliente'
};

type Filtro = 'todos' | 'trainer' | 'staff' | 'inactivos';

const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: 'trainer', etiqueta: 'Entrenadores' },
  { valor: 'staff', etiqueta: 'Recepción' },
  { valor: 'inactivos', etiqueta: 'Inactivos' }
];

interface Formulario {
  documentType: TipoDocumento;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  staff: boolean;
  trainer: boolean;
  specialty: string;
  certification: string;
  hireDate: string;
}

function vacio(): Formulario {
  return {
    documentType: 'CC',
    documentNumber: '',
    firstName: '',
    lastName: '',
    birthDate: '',
    email: '',
    // Sin rol marcado: quien crea el miembro elige a conciencia (antes Recepción venía marcada y se heredaba).
    staff: false,
    trainer: false,
    specialty: '',
    certification: '',
    hireDate: ''
  };
}

/**
 * «Personal y roles» (mockup 19, US-11). Las pestañas Todos, Entrenadores y Recepción filtran en el servidor
 * (`role`); «Inactivos» filtra en el front sobre la página cargada (GET /staff no filtra por estado) y por eso la lista
 * se pide de a 50. El rol Administrador no se edita aquí: solo lo asigna el Master y PATCH /staff solo acepta staff o
 * trainer. El panel lateral se cierra con Escape y devuelve el foco al botón que lo abrió.
 */
@Component({
  selector: 'app-personal',
  imports: [FormsModule, PaginacionComponent],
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
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .cuerpo.con-panel {
      grid-template-columns: minmax(0, 1fr) minmax(320px, 400px);
    }
    .filtros {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--espacio-1);
      margin: 0 0 var(--espacio-3);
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
    .persona {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
      min-width: 0;
    }
    .persona small {
      display: block;
      color: var(--texto-suave);
    }
    .roles {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-1);
    }
    tr.seleccionada {
      background: color-mix(in srgb, var(--acento) 14%, transparent);
    }
    .panel {
      display: grid;
      gap: var(--espacio-3);
      padding: var(--espacio-4);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .panel:focus-visible {
      outline-offset: 4px;
    }
    .panel h2 {
      margin: 0;
      font-size: 1.25rem;
    }
    .panel-cabecera {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--espacio-12);
    }
    .panel form {
      display: grid;
      gap: var(--espacio-3);
    }
    .roles-ayuda {
      display: grid;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .roles-ayuda li {
      display: grid;
      gap: 2px;
    }
    .roles-ayuda span {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .temporal code {
      display: inline-block;
      padding: var(--espacio-2) var(--espacio-12);
      font-size: 1.125rem;
      background: color-mix(in srgb, var(--texto) 8%, var(--superficie));
      border-radius: var(--radio);
      user-select: all;
    }
    @media (max-width: 1000px) {
      .cuerpo.con-panel {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina" aria-labelledby="titulo-personal">
      <div class="nf-cabecera">
        <header>
          <p class="fecha">
            {{ nombreGimnasio() }}@if (totalPersonal() !== null) {
              · {{ totalPersonal() }} {{ totalPersonal() === 1 ? 'persona' : 'personas' }} en el personal
            }
          </p>
          <h1 id="titulo-personal">Personal y roles</h1>
        </header>
        <button type="button" class="nf-boton" (click)="nuevo($event)">Nuevo miembro</button>
      </div>

      @if (resultado(); as r) {
        @if (r.temporaryPassword) {
          <section class="nf-tarjeta nf-aviso temporal" role="status">
            <p>Cuenta creada. Contraseña temporal (se muestra una sola vez):</p>
            <p>
              <code>{{ r.temporaryPassword }}</code>
            </p>
            <button type="button" class="nf-boton-sec" (click)="cerrarResultado()">Ya la copié</button>
          </section>
        } @else {
          <section class="nf-tarjeta nf-aviso" role="status">
            <p>{{ r.firstName }} {{ r.lastName }} ya existía y ahora tiene afiliación al gimnasio.</p>
            <button type="button" class="nf-boton-sec" (click)="cerrarResultado()">Cerrar</button>
          </section>
        }
      }

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }

      <div class="cuerpo" [class.con-panel]="formulario() !== null">
        <div>
          <ul class="filtros" aria-label="Filtrar el personal">
            @for (f of filtros; track f.valor) {
              <li>
                <button type="button" [attr.aria-pressed]="filtro() === f.valor" (click)="elegirFiltro(f.valor)">
                  {{ f.etiqueta }}
                </button>
              </li>
            }
          </ul>

          @if (cargando()) {
            <p class="nf-ayuda" role="status">Cargando el personal…</p>
          } @else if (visibles().length === 0) {
            <p class="nf-vacio">{{ mensajeVacio() }}</p>
          } @else {
            <div class="nf-tabla-envoltorio">
              <table class="nf-tabla">
                <caption class="solo-lectores">Personal del gimnasio</caption>
                <thead>
                  <tr>
                    <th scope="col">Persona</th>
                    <th scope="col">Roles</th>
                    <th scope="col">Estado</th>
                    <th scope="col"><span class="solo-lectores">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (p of visibles(); track p.memberId) {
                    <tr [class.seleccionada]="seleccionado()?.memberId === p.memberId">
                      <td>
                        <span class="persona">
                          <span class="nf-avatar" aria-hidden="true">{{ iniciales(p.firstName + ' ' + p.lastName) }}</span>
                          <span>
                            <strong>{{ p.firstName }} {{ p.lastName }}</strong>
                            <small>{{ p.email }}</small>
                          </span>
                        </span>
                      </td>
                      <td>
                        <span class="roles">
                          @for (r of rolesDe(p); track r) {
                            <span class="nf-insignia">{{ r }}</span>
                          }
                        </span>
                      </td>
                      <td>
                        <span class="nf-insignia" [class.exito]="p.active" [class.alerta]="!p.active">
                          {{ p.active ? 'Activo' : 'Inactivo' }}
                        </span>
                      </td>
                      <td class="nf-acciones-celda">
                        <button
                          type="button"
                          class="editar nf-boton-sec"
                          [attr.aria-label]="'Editar a ' + p.firstName + ' ' + p.lastName"
                          (click)="editar(p, $event)"
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (filtro() === 'inactivos' && (pagina()?.totalPages ?? 0) > 1) {
              <p class="nf-ayuda" role="note">
                «Inactivos» revisa solo las {{ pagina()!.content.length }} personas de esta página, porque la lista no se puede
                filtrar por estado en el servidor. Pasa de página para ver al resto.
              </p>
            }
            @if (pagina(); as p) {
              @if (p.totalPages > 1) {
                <app-paginacion
                  [pagina]="p.page"
                  [paginas]="p.totalPages"
                  [total]="p.totalElements"
                  etiqueta="personas"
                  (cambiar)="irA($event)"
                />
              }
            }
          }
        </div>

        @if (formulario(); as f) {
          <aside #panel class="panel" role="dialog" aria-modal="false" aria-labelledby="titulo-panel" tabindex="-1">
            <div class="panel-cabecera">
              <div>
                <h2 id="titulo-panel">{{ tituloPanel() }}</h2>
                @if (seleccionado(); as s) {
                  <p class="nf-ayuda">{{ s.email }}</p>
                }
              </div>
              <button type="button" class="nf-boton-sec" aria-label="Cerrar el panel" (click)="cancelar()">Cerrar</button>
            </div>

            @if (temporal(); as t) {
              <div class="temporal" role="status">
                <p>Contraseña temporal de {{ t.nombre }} (se muestra una sola vez):</p>
                <p>
                  <code>{{ t.clave }}</code>
                </p>
                <button type="button" class="nf-boton-sec" (click)="temporal.set(null)">Ya la copié</button>
              </div>
            }

            @if (soloLectura()) {
              <p class="nf-ayuda">
                El Administrador es uno por gimnasio y lo asigna el Master: aquí no se edita ni se desactiva.
              </p>
              <p class="roles">
                @for (r of rolesDe(seleccionado()!); track r) {
                  <span class="nf-insignia">{{ r }}</span>
                }
              </p>
            } @else {
              <form (ngSubmit)="guardar()" novalidate>
                @if (editandoId() === null) {
                  <label class="nf-campo">
                    Tipo de documento
                    <select class="nf-entrada" name="documentType" [(ngModel)]="f.documentType">
                      <option value="CC">CC</option>
                      <option value="CE">CE</option>
                      <option value="PPT">PPT</option>
                      <option value="PA">PA</option>
                    </select>
                  </label>
                  @if (errores()['documentType']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['documentType'] }}</p>
                  }
                  <label class="nf-campo">
                    Número de documento
                    <input class="nf-entrada" name="documentNumber" [(ngModel)]="f.documentNumber" />
                  </label>
                  @if (errores()['documentNumber']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['documentNumber'] }}</p>
                  }
                  <label class="nf-campo">
                    Nombre
                    <input class="nf-entrada" name="firstName" [(ngModel)]="f.firstName" />
                  </label>
                  @if (errores()['firstName']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['firstName'] }}</p>
                  }
                  <label class="nf-campo">
                    Apellido
                    <input class="nf-entrada" name="lastName" [(ngModel)]="f.lastName" />
                  </label>
                  @if (errores()['lastName']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['lastName'] }}</p>
                  }
                  <label class="nf-campo">
                    Fecha de nacimiento
                    <input class="nf-entrada" name="birthDate" type="date" [(ngModel)]="f.birthDate" />
                  </label>
                  @if (errores()['birthDate']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['birthDate'] }}</p>
                  }
                  <label class="nf-campo">
                    Correo
                    <input class="nf-entrada" name="email" type="email" [(ngModel)]="f.email" />
                  </label>
                  @if (errores()['email']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['email'] }}</p>
                  }
                }
                <fieldset class="nf-conjunto">
                  <legend>Roles en {{ nombreGimnasio() || 'el gimnasio' }}</legend>
                  <label class="nf-casilla">
                    <input name="trainer" type="checkbox" [(ngModel)]="f.trainer" />
                    Entrenador
                  </label>
                  <label class="nf-casilla">
                    <input name="staff" type="checkbox" [(ngModel)]="f.staff" />
                    Recepción
                  </label>
                </fieldset>
                <ul class="roles-ayuda">
                  <li>
                    <strong>Entrenador</strong>
                    <span>Ve a sus clientes, crea rutinas y dicta clases.</span>
                  </li>
                  <li>
                    <strong>Recepción</strong>
                    <span>Registra entradas, afilia clientes y registra pagos.</span>
                  </li>
                  <li>
                    <strong>Administrador</strong>
                    <span>Solo uno por gimnasio. Lo asigna el Master.</span>
                  </li>
                </ul>
                @if (errores()['roles']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['roles'] }}</p>
                }
                @if (f.trainer) {
                  <label class="nf-campo">
                    Especialidad
                    <input class="nf-entrada" name="specialty" [(ngModel)]="f.specialty" />
                  </label>
                  @if (errores()['specialty']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['specialty'] }}</p>
                  }
                  <label class="nf-campo">
                    Certificación
                    <input class="nf-entrada" name="certification" [(ngModel)]="f.certification" />
                  </label>
                  @if (errores()['certification']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['certification'] }}</p>
                  }
                  <label class="nf-campo">
                    Fecha de contratación
                    <input class="nf-entrada" name="hireDate" type="date" [(ngModel)]="f.hireDate" />
                  </label>
                  @if (errores()['hireDate']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['hireDate'] }}</p>
                  }
                }
                <p class="nf-ayuda">No ves datos de salud ni de contacto de los clientes. Solo recepción los consulta.</p>
                @if (errorGeneral()) {
                  <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
                }
                <div class="nf-acciones">
                  <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar</button>
                  <button type="button" class="nf-boton-sec" (click)="cancelar()">Cancelar</button>
                </div>
              </form>
            }

            @if (seleccionado(); as s) {
              @if (!soloLectura()) {
                <div class="nf-acciones" aria-label="Acciones sobre la cuenta">
                  <button type="button" class="alternar nf-boton-sec" (click)="alternar(s)">
                    {{ s.active ? 'Desactivar' : 'Activar' }}
                  </button>
                  @if (confirmandoClave()) {
                    <button type="button" class="confirmar-clave nf-boton-sec nf-boton-peligro" (click)="restablecer(s)">
                      Sí, cerrar sus sesiones y crear la clave
                    </button>
                    <button type="button" class="nf-boton-sec" (click)="confirmandoClave.set(false)">No</button>
                  } @else {
                    <button type="button" class="clave nf-boton-sec" (click)="confirmandoClave.set(true)">
                      Contraseña temporal
                    </button>
                  }
                </div>
                @if (errorCuenta()) {
                  <p class="nf-alerta" role="alert">{{ errorCuenta() }}</p>
                }
              }
            }
          </aside>
        }
      </div>
    </section>
  `
})
export class PersonalComponent implements OnInit {
  private readonly api = inject(PersonalService);
  private readonly sesion = inject(SessionService);
  private readonly injector = inject(Injector);
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly filtros = FILTROS;
  protected readonly iniciales = iniciales;

  protected readonly nombreGimnasio = computed(() => this.sesion.establecimiento()?.name ?? '');
  protected readonly filtro = signal<Filtro>('todos');
  protected readonly pagina = signal<Pagina<Personal> | null>(null);
  /** Total de personas del personal sin filtrar por rol (el encabezado no cambia con la pestaña). */
  protected readonly totalPersonal = signal<number | null>(null);
  private paginaActual = 0;
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly visibles = computed(() => {
    const lista = this.pagina()?.content ?? [];
    return this.filtro() === 'inactivos' ? lista.filter((p) => !p.active) : lista;
  });
  protected readonly mensajeVacio = computed(() => {
    switch (this.filtro()) {
      case 'trainer':
        return 'Aún no hay entrenadores. Agrégalos con «Nuevo miembro».';
      case 'staff':
        return 'Aún no hay personal de recepción. Agrégalo con «Nuevo miembro».';
      case 'inactivos':
        return 'Nadie está inactivo en esta página.';
      default:
        return 'No hay personal registrado. Agrega a la primera persona con «Nuevo miembro».';
    }
  });

  protected readonly formulario = signal<Formulario | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly seleccionado = signal<Personal | null>(null);
  protected readonly soloLectura = computed(() => this.seleccionado()?.roles.includes('admin') ?? false);
  protected readonly tituloPanel = computed(() => {
    const s = this.seleccionado();
    if (s) return `${s.firstName} ${s.lastName}`;
    return 'Nuevo miembro del personal';
  });
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly errorCuenta = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly confirmandoClave = signal(false);
  // Las contraseñas temporales viven solo en estos signals: no se guardan en storage ni se escriben en logs.
  protected readonly resultado = signal<ResultadoPersonal | null>(null);
  protected readonly temporal = signal<{ nombre: string; clave: string } | null>(null);

  private disparador: HTMLElement | null = null;

  ngOnInit() {
    this.recargar();
  }

  @HostListener('document:keydown.escape')
  protected alEscape() {
    if (this.formulario() !== null) this.cancelar();
  }

  protected rolesDe(p: Personal): string[] {
    return p.roles.filter((r) => r !== 'client').map((r) => ETIQUETAS[r] ?? r);
  }

  protected elegirFiltro(f: Filtro) {
    const rolAntes = this.rolDelFiltro(this.filtro());
    this.filtro.set(f);
    if (this.rolDelFiltro(f) !== rolAntes) {
      this.paginaActual = 0;
      this.recargar();
    }
  }

  private rolDelFiltro(f: Filtro): string | undefined {
    return f === 'trainer' || f === 'staff' ? f : undefined;
  }

  protected nuevo(evento?: Event) {
    this.abrir(null, null, vacio(), evento);
  }

  protected editar(p: Personal, evento?: Event) {
    this.abrir(
      p.memberId,
      p,
      {
        ...vacio(),
        staff: p.roles.includes('staff'),
        trainer: p.roles.includes('trainer'),
        specialty: p.trainerProfile?.specialty ?? '',
        certification: p.trainerProfile?.certification ?? '',
        hireDate: p.trainerProfile?.hireDate ?? ''
      },
      evento
    );
  }

  protected cancelar() {
    this.formulario.set(null);
    this.seleccionado.set(null);
    this.temporal.set(null);
    this.confirmandoClave.set(false);
    this.errorCuenta.set(null);
    // El foco vuelve al botón que abrió el panel (si sigue en pantalla).
    const destino = this.disparador;
    this.disparador = null;
    if (destino?.isConnected) destino.focus();
  }

  protected cerrarResultado() {
    this.resultado.set(null);
  }

  protected guardar() {
    const f = this.formulario();
    if (!f) return;
    const id = this.editandoId();
    this.errorGeneral.set(null);
    if (!f.staff && !f.trainer) {
      this.errores.set({ roles: 'Elige al menos un rol' });
      return;
    }
    this.guardando.set(true);
    this.errores.set({});
    const roles = [...(f.staff ? ['staff' as const] : []), ...(f.trainer ? ['trainer' as const] : [])];
    const entrenador: CambiosPersonal = { roles };
    if (f.trainer) {
      if (f.specialty.trim()) entrenador.specialty = f.specialty.trim();
      if (f.certification.trim()) entrenador.certification = f.certification.trim();
      if (f.hireDate) entrenador.hireDate = f.hireDate;
    }
    if (id === null) {
      const datos: DatosPersonal = {
        documentType: f.documentType,
        documentNumber: f.documentNumber.trim(),
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        birthDate: f.birthDate,
        email: f.email.trim(),
        ...entrenador
      };
      this.api.crear(datos).subscribe({
        next: (r) => {
          this.guardando.set(false);
          this.cancelar();
          this.resultado.set(r);
          this.recargar();
        },
        error: (e: HttpErrorResponse) => this.fallo(e)
      });
    } else {
      this.api.editar(id, entrenador).subscribe({
        next: () => {
          this.guardando.set(false);
          this.cancelar();
          this.recargar();
        },
        error: (e: HttpErrorResponse) => this.fallo(e)
      });
    }
  }

  protected alternar(p: Personal) {
    this.errorCuenta.set(null);
    const peticion = p.active ? this.api.desactivar(p.memberId) : this.api.activar(p.memberId);
    peticion.subscribe({
      next: () => this.recargar(),
      error: (e: HttpErrorResponse) => this.errorCuenta.set(errorDeApi(e).mensaje)
    });
  }

  /** POST /auth/users/{userId}/password-reset: devuelve la clave temporal una sola vez y cierra las sesiones de la cuenta. */
  protected restablecer(p: Personal) {
    this.errorCuenta.set(null);
    this.confirmandoClave.set(false);
    this.api.restablecerContrasena(p.userId).subscribe({
      next: (r) => this.temporal.set({ nombre: `${p.firstName} ${p.lastName}`, clave: r.temporaryPassword }),
      error: (e: HttpErrorResponse) => {
        // 403 si la persona tiene varias afiliaciones y ya inició sesión (solo el Master), 404 si no es de este gimnasio.
        this.errorCuenta.set(errorDeApi(e).mensaje);
      }
    });
  }

  private fallo(e: HttpErrorResponse) {
    this.guardando.set(false);
    const { campo, mensaje } = errorDeApi(e);
    const cuerpo = e.error as { field?: string } | null;
    const campoApi = campo ?? (e.status === 409 && cuerpo?.field ? cuerpo.field : null);
    if (campoApi) this.errores.set({ [campoApi]: mensaje });
    else this.errorGeneral.set(mensaje);
  }

  private abrir(id: number | null, persona: Personal | null, datos: Formulario, evento?: Event) {
    this.disparador = (evento?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.editandoId.set(id);
    this.seleccionado.set(persona);
    this.errores.set({});
    this.errorGeneral.set(null);
    this.errorCuenta.set(null);
    this.temporal.set(null);
    this.confirmandoClave.set(false);
    this.formulario.set(datos);
    // El foco pasa al panel cuando ya está dibujado, para que el teclado siga ahí.
    afterNextRender(() => this.panelRef()?.nativeElement.focus(), { injector: this.injector });
  }

  protected irA(pagina: number) {
    this.paginaActual = Math.max(pagina, 0);
    this.recargar();
  }

  private recargar() {
    this.cargando.set(this.pagina() === null);
    const rol = this.rolDelFiltro(this.filtro());
    this.api.listar(this.paginaActual, TAMANO_MAXIMO, rol).subscribe({
      next: (datos) => {
        // Si la página actual quedó vacía (p. ej. desapareció el último de la página), se retrocede una.
        if (datos.content.length === 0 && datos.page > 0 && datos.totalPages > 0) {
          this.paginaActual = datos.totalPages - 1;
          this.recargar();
          return;
        }
        this.pagina.set(datos);
        if (rol === undefined) this.totalPersonal.set(datos.totalElements);
        // Si el panel está abierto sobre alguien, se refresca con su estado nuevo (p. ej. tras activar o desactivar).
        const abierto = this.seleccionado();
        if (abierto) {
          const nuevo = datos.content.find((p) => p.memberId === abierto.memberId);
          if (nuevo) this.seleccionado.set(nuevo);
        }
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
