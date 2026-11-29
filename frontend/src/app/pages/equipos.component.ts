import { DatePipe } from '@angular/common';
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
import { ActivatedRoute } from '@angular/router';
import { Equipo, EquiposService, EstadoEquipo, ETIQUETA_ESTADO_EQUIPO } from '../core/equipos.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ilustracionEquipo, imagenEquipo } from '../core/imagenes';
import { RevelarDirective } from '../core/revelar.directive';
import { Sede, SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';

interface FormularioEquipo {
  branchId: number | null;
  name: string;
  category: string;
  status: EstadoEquipo;
  acquisitionDate: string;
  imageUrl: string;
}

const CATEGORIAS = ['Cardio', 'Fuerza', 'Pesas libres', 'Funcional'];
const CAMPOS_FORMULARIO = new Set(['branchId', 'name', 'category', 'acquisitionDate', 'imageUrl', 'status']);

/** Tono de la insignia de estado (siempre con texto, nunca solo color). */
const TONO_ESTADO: Record<EstadoEquipo, string> = {
  available: 'exito',
  maintenance: 'aviso',
  out_of_service: 'alerta',
  retired: ''
};

/**
 * Equipo de las sedes (US-12; mockup 21). El Administrador lo registra y mantiene con tarjetas, filtro por estado (con
 * conteo) y por sede; el Staff lo consulta con la vista de siempre (solo lectura).
 */
@Component({
  selector: 'app-equipos',
  imports: [FormsModule, DatePipe, RevelarDirective],
  styles: `
    .fecha {
      margin: 0;
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--texto-suave);
    }
    .titulo-admin {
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
      grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
    }
    .barra {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
      margin-bottom: var(--espacio-3);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .chips button {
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
    .chips button[aria-pressed='true'] {
      color: var(--lateral-texto);
      background: var(--lateral);
      border-color: var(--lateral);
    }
    .barra select {
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .tarjetas {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
      gap: var(--espacio-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .equipo {
      display: grid;
      grid-template-rows: auto 1fr;
      overflow: hidden;
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .equipo img {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 10;
      object-fit: cover;
      background: color-mix(in srgb, var(--texto) 6%, var(--superficie));
    }
    .equipo-cuerpo {
      display: grid;
      gap: var(--espacio-2);
      align-content: start;
      padding: var(--espacio-3);
    }
    .equipo-cuerpo h2 {
      margin: 0;
      font-size: 1.0625rem;
    }
    .equipo-cuerpo p {
      margin: 0;
    }
    .cambio {
      display: grid;
      gap: var(--espacio-1);
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .cambio select {
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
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
    .panel h2 {
      margin: 0;
      font-size: 1.25rem;
    }
    .panel form {
      display: grid;
      gap: var(--espacio-3);
    }
    .panel .nf-vista-previa {
      max-width: 100%;
      border-radius: var(--radio);
    }
    @media (max-width: 1000px) {
      .cuerpo.con-panel {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      @if (puedeGestionar()) {
        <div class="nf-cabecera">
          <header>
            <p class="fecha">
              {{ nombreGimnasio() }}@if (!cargando()) {
                · {{ equipos().length }} {{ equipos().length === 1 ? 'equipo' : 'equipos' }}
              }
            </p>
            <h1 class="titulo-admin">Equipos</h1>
          </header>
          <button type="button" class="nf-boton" (click)="nuevo($event)">Registrar equipo</button>
        </div>
      } @else {
        <div class="nf-cabecera">
          <h1>Equipo de las sedes</h1>
        </div>
      }

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }
      @if (bajaPendiente(); as e) {
        <div class="nf-alerta" role="alertdialog" aria-label="Confirmar la baja del equipo">
          <p>
            Dar de baja «{{ e.name }}» es definitivo: después no podrá cambiar de estado.
          </p>
          <div class="nf-acciones">
            <button type="button" class="nf-boton" (click)="confirmarBaja()">Confirmar baja</button>
            <button type="button" class="nf-boton-sec" (click)="bajaPendiente.set(null)">Cancelar</button>
          </div>
        </div>
      }

      @if (puedeGestionar()) {
        <div class="cuerpo" [class.con-panel]="formulario() !== null">
          <div>
            <div class="barra">
              <ul class="chips" aria-label="Filtrar por estado">
                @for (c of chips(); track c.valor) {
                  <li>
                    <button type="button" [attr.aria-pressed]="chipEstado() === c.valor" (click)="chipEstado.set(c.valor)">
                      {{ c.etiqueta }} · {{ c.cuenta }}
                    </button>
                  </li>
                }
              </ul>
              <select
                name="filtroSede"
                aria-label="Sede"
                [ngModel]="filtroSede()"
                (ngModelChange)="filtrar('sede', $event)"
              >
                <option [ngValue]="null">Todas las sedes</option>
                @for (s of sedes(); track s.id) {
                  <option [ngValue]="s.id">{{ s.name }}</option>
                }
              </select>
              <input type="search" name="filtroNombre" aria-label="Buscar equipo por nombre" placeholder="Buscar por nombre…"
                     [ngModel]="filtroNombre()" (ngModelChange)="filtrar('nombre', $event)" />
            </div>

            @if (cargando()) {
              <ul class="tarjetas" aria-hidden="true">
                @for (i of [1, 2, 3, 4, 5, 6]; track i) {
                  <li class="equipo">
                    <div class="nf-esqueleto-bloque nf-esqueleto-imagen"></div>
                    <div class="equipo-cuerpo">
                      <div class="nf-esqueleto">
                        <div class="nf-esqueleto-bloque nf-esqueleto-linea media"></div>
                        <div class="nf-esqueleto-bloque nf-esqueleto-linea corta"></div>
                      </div>
                    </div>
                  </li>
                }
              </ul>
              <p class="solo-lectores" role="status">Cargando los equipos…</p>
            } @else if (visibles().length === 0) {
              <p class="nf-vacio">
                {{ equipos().length === 0 ? 'Aún no hay equipos en esta sede. Registra el primero con «Registrar equipo».' : 'Ningún equipo tiene ese estado.' }}
              </p>
            } @else {
              <ul class="tarjetas">
                @for (e of visibles(); track e.id) {
                  <li class="equipo" appRevelar [style.view-transition-name]="'equipo-' + e.id">
                    <img [src]="imagen(e)" [alt]="e.name" loading="lazy" (error)="respaldoImagen($event, e)" />
                    <div class="equipo-cuerpo">
                      <p>
                        <span class="nf-insignia" [class]="'nf-insignia ' + tono(e.status)">{{ etiqueta(e.status) }}</span>
                      </p>
                      <p class="nf-ayuda">{{ e.category ? e.category + ' · ' : '' }}{{ e.branchName }}</p>
                      <h2>{{ e.name }}</h2>
                      @if (e.acquisitionDate) {
                        <p class="nf-ayuda">Adquirido: {{ e.acquisitionDate | date: 'dd/MM/yyyy' }}</p>
                      }
                      <div class="nf-acciones">
                        @if (e.status !== 'retired') {
                          <button
                            type="button"
                            class="cambiar nf-boton-sec"
                            [attr.aria-expanded]="cambiandoId() === e.id"
                            [attr.aria-label]="'Cambiar estado de ' + e.name"
                            (click)="alternarCambio(e)"
                          >
                            Cambiar estado
                          </button>
                        }
                        <button
                          type="button"
                          class="editar nf-boton-sec"
                          [attr.aria-label]="'Editar ' + e.name"
                          (click)="editar(e, $event)"
                        >
                          Editar
                        </button>
                      </div>
                      @if (cambiandoId() === e.id) {
                        <label class="cambio">
                          Nuevo estado
                          <select [attr.aria-label]="'Estado de ' + e.name" (change)="cambiarEstado(e, $any($event.target))">
                            @for (s of estados; track s.valor) {
                              <option [value]="s.valor" [selected]="s.valor === e.status">{{ s.etiqueta }}</option>
                            }
                          </select>
                        </label>
                      }
                    </div>
                  </li>
                }
              </ul>
            }
          </div>

          @if (formulario(); as f) {
            <aside #panel class="panel" role="dialog" aria-modal="false" aria-labelledby="titulo-panel" tabindex="-1">
              <form (ngSubmit)="guardar()" novalidate>
                <h2 id="titulo-panel">{{ editandoId() === null ? 'Nuevo equipo' : 'Editar equipo' }}</h2>
                @if (editandoId() === null) {
                  <label class="nf-campo">
                    Sede
                    <select class="nf-entrada" name="sede" [(ngModel)]="f.branchId">
                      <option [ngValue]="null">Selecciona…</option>
                      @for (s of sedesActivas(); track s.id) {
                        <option [ngValue]="s.id">{{ s.name }}</option>
                      }
                    </select>
                  </label>
                  @if (errores()['branchId']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['branchId'] }}</p>
                  }
                }
                <label class="nf-campo">
                  Nombre
                  <input class="nf-entrada" name="nombre" [(ngModel)]="f.name" />
                </label>
                @if (errores()['name']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['name'] }}</p>
                }
                <label class="nf-campo">
                  Categoría
                  <input class="nf-entrada" name="categoria" list="categorias-equipo" [(ngModel)]="f.category" />
                  <datalist id="categorias-equipo">
                    @for (c of categorias; track c) {
                      <option [value]="c"></option>
                    }
                  </datalist>
                </label>
                @if (errores()['category']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['category'] }}</p>
                }
                @if (editandoId() === null) {
                  <label class="nf-campo">
                    Estado
                    <select class="nf-entrada" name="estadoInicial" [(ngModel)]="f.status">
                      @for (e of estados; track e.valor) {
                        <option [value]="e.valor">{{ e.etiqueta }}</option>
                      }
                    </select>
                  </label>
                }
                <label class="nf-campo">
                  Fecha de adquisición
                  <input class="nf-entrada" name="adquisicion" type="date" [(ngModel)]="f.acquisitionDate" />
                </label>
                @if (errores()['acquisitionDate']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['acquisitionDate'] }}</p>
                }
                <label class="nf-campo">
                  Imagen (dirección https://…, opcional)
                  <input class="nf-entrada" name="imagen" [(ngModel)]="f.imageUrl" />
                </label>
                @if (errores()['imageUrl']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['imageUrl'] }}</p>
                } @else {
                  <p class="nf-ayuda">
                    Usa la ruta de un archivo del proyecto (por ejemplo /img/ejemplo.jpg) o una dirección https://.
                  </p>
                }
                @if (f.imageUrl.trim()) {
                  <img class="nf-vista-previa" [src]="f.imageUrl.trim()" alt="Vista previa de la imagen" />
                }
                @if (errorGeneral()) {
                  <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
                }
                <div class="nf-acciones">
                  <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar</button>
                  <button type="button" class="nf-boton-sec" (click)="cancelar()">Cancelar</button>
                </div>
              </form>
            </aside>
          }
        </div>
      } @else {
        <div class="nf-filtros">
          <label>
            Sede
            <select name="filtroSede" [ngModel]="filtroSede()" (ngModelChange)="filtrar('sede', $event)">
              <option [ngValue]="null">Todas</option>
              @for (s of sedes(); track s.id) {
                <option [ngValue]="s.id">{{ s.name }}</option>
              }
            </select>
          </label>
          <label>
            Estado
            <select name="filtroEstado" [ngModel]="filtroEstado()" (ngModelChange)="filtrar('estado', $event)">
              <option value="">Todos</option>
              @for (e of estados; track e.valor) {
                <option [value]="e.valor">{{ e.etiqueta }}</option>
              }
            </select>
          </label>
          <label>
            Categoría
            <input name="filtroCategoria" [ngModel]="filtroCategoria()" (ngModelChange)="filtrar('categoria', $event)" />
          </label>
          <label>
            Nombre
            <input type="search" name="filtroNombre" aria-label="Buscar equipo por nombre" placeholder="Buscar por nombre…"
                   [ngModel]="filtroNombre()" (ngModelChange)="filtrar('nombre', $event)" />
          </label>
        </div>

        @if (cargando()) {
          <ul class="nf-galeria" aria-hidden="true">
            @for (i of [1, 2, 3, 4, 5, 6]; track i) {
              <li class="nf-media">
                <div class="nf-esqueleto-bloque nf-esqueleto-imagen"></div>
                <div class="nf-media-cuerpo">
                  <div class="nf-esqueleto">
                    <div class="nf-esqueleto-bloque nf-esqueleto-linea media"></div>
                    <div class="nf-esqueleto-bloque nf-esqueleto-linea corta"></div>
                  </div>
                </div>
              </li>
            }
          </ul>
          <p class="solo-lectores" role="status">Cargando…</p>
        } @else if (porNombre().length === 0) {
          <p class="nf-vacio">No hay equipo registrado con esos filtros.</p>
        } @else {
          <ul class="nf-galeria">
            @for (e of porNombre(); track e.id) {
              <li class="nf-media" appRevelar [style.view-transition-name]="'equipo-' + e.id">
                <img [src]="imagen(e)" [alt]="e.name" loading="lazy" (error)="respaldoImagen($event, e)" />
                <div class="nf-media-cuerpo">
                  <h2>{{ e.name }}</h2>
                  <p class="nf-ayuda">{{ e.branchName }}{{ e.category ? ' · ' + e.category : '' }}</p>
                  <p>
                    <span class="nf-insignia" [class.ok]="e.status === 'available'" [class.alerta]="e.status !== 'available'">
                      {{ etiqueta(e.status) }}
                    </span>
                  </p>
                  @if (e.acquisitionDate) {
                    <p class="nf-ayuda">Adquirido el {{ e.acquisitionDate | date: 'dd/MM/yyyy' }}</p>
                  }
                </div>
              </li>
            }
          </ul>
        }
      }
    </section>
  `
})
export class EquiposComponent implements OnInit {
  private readonly api = inject(EquiposService);
  private readonly sedesApi = inject(SedesService);
  private readonly sesion = inject(SessionService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly categorias = CATEGORIAS;
  protected readonly estados = (Object.keys(ETIQUETA_ESTADO_EQUIPO) as EstadoEquipo[]).map((valor) => ({
    valor,
    etiqueta: ETIQUETA_ESTADO_EQUIPO[valor]
  }));
  protected readonly puedeGestionar = computed(() => this.sesion.roles().includes('admin'));
  protected readonly nombreGimnasio = computed(() => this.sesion.establecimiento()?.name ?? '');
  protected readonly equipos = signal<Equipo[]>([]);
  protected readonly sedes = signal<Sede[]>([]);
  protected readonly sedesActivas = computed(() => this.sedes().filter((s) => s.active));
  protected readonly filtroSede = signal<number | null>(null);
  protected readonly filtroEstado = signal<'' | EstadoEquipo>('');
  protected readonly filtroCategoria = signal('');
  /** Nombre desde la paleta de comandos (?q=): se filtra en el cliente, la lista no se pagina. */
  protected readonly filtroNombre = signal('');
  protected readonly porNombre = computed(() => {
    const q = this.filtroNombre().trim().toLowerCase();
    if (!q) return this.equipos();
    const sinAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return this.equipos().filter((e) => sinAcentos(e.name).includes(sinAcentos(q)));
  });
  /** Filtro por estado del Administrador: se calcula en el front con la lista de la sede (el inventario no se pagina). */
  protected readonly chipEstado = signal<'' | EstadoEquipo>('');
  protected readonly cambiandoId = signal<number | null>(null);
  protected readonly cargando = signal(true);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly formulario = signal<FormularioEquipo | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly bajaPendiente = signal<Equipo | null>(null);

  protected readonly chips = computed(() => {
    const todos = this.equipos();
    return [
      { valor: '' as const, etiqueta: 'Todos', cuenta: todos.length },
      ...this.estados.map((e) => ({
        valor: e.valor,
        etiqueta: e.etiqueta,
        cuenta: todos.filter((x) => x.status === e.valor).length
      }))
    ];
  });
  protected readonly visibles = computed(() => {
    const estado = this.chipEstado();
    const lista = this.porNombre();
    return estado ? lista.filter((e) => e.status === estado) : lista;
  });

  protected imagen = imagenEquipo;

  /** Si la foto no carga (p. ej. aún no se copiaron los archivos), cae a la ilustración sin reintentar. */
  protected respaldoImagen(evento: Event, e: Equipo) {
    const img = evento.target as HTMLImageElement;
    img.onerror = null;
    img.src = ilustracionEquipo(e);
  }

  private disparador: HTMLElement | null = null;

  protected etiqueta(estado: EstadoEquipo): string {
    return ETIQUETA_ESTADO_EQUIPO[estado];
  }

  protected tono(estado: EstadoEquipo): string {
    return TONO_ESTADO[estado];
  }

  ngOnInit() {
    const q = this.ruta.snapshot.queryParamMap.get('q');
    if (q) this.filtroNombre.set(q);
    this.sedesApi.listar().subscribe((s) => this.sedes.set(s));
    this.recargar();
  }

  @HostListener('document:keydown.escape')
  protected alEscape() {
    if (this.formulario() !== null) this.cancelar();
  }

  protected filtrar(cual: 'sede' | 'estado' | 'categoria' | 'nombre', valor: unknown) {
    if (cual === 'sede') this.filtroSede.set(valor as number | null);
    else if (cual === 'estado') this.filtroEstado.set(valor as '' | EstadoEquipo);
    else if (cual === 'nombre') this.filtroNombre.set(valor as string);
    else this.filtroCategoria.set(valor as string);
    this.recargar();
  }

  protected nuevo(evento?: Event) {
    const activas = this.sedesActivas();
    this.abrir(null, evento, {
      branchId: activas.length === 1 ? activas[0].id : null,
      name: '',
      category: '',
      status: 'available',
      acquisitionDate: '',
      imageUrl: ''
    });
  }

  protected editar(e: Equipo, evento?: Event) {
    this.abrir(e.id, evento, {
      branchId: e.branchId,
      name: e.name,
      category: e.category ?? '',
      status: e.status,
      acquisitionDate: e.acquisitionDate ?? '',
      imageUrl: e.imageUrl ?? ''
    });
  }

  private abrir(id: number | null, evento: Event | undefined, datos: FormularioEquipo) {
    this.disparador = (evento?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.editandoId.set(id);
    this.errores.set({});
    this.errorGeneral.set(null);
    this.formulario.set(datos);
    afterNextRender(() => this.panelRef()?.nativeElement.focus(), { injector: this.injector });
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
    this.errores.set({});
    this.errorGeneral.set(null);
    const id = this.editandoId();
    if (id === null && f.branchId === null) {
      this.errores.set({ branchId: 'Selecciona la sede.' });
      return;
    }
    if (!f.name.trim()) {
      this.errores.set({ name: 'El nombre es obligatorio.' });
      return;
    }
    const datos = {
      name: f.name.trim(),
      category: f.category.trim() || null,
      acquisitionDate: f.acquisitionDate || null,
      imageUrl: f.imageUrl.trim() || null
    };
    this.guardando.set(true);
    const peticion =
      id === null ? this.api.crear(f.branchId as number, datos, f.status) : this.api.editar(id, datos);
    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.cancelar();
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const cuerpo = e.error as { field?: string } | null;
        const campo = cuerpo?.field && CAMPOS_FORMULARIO.has(cuerpo.field) ? cuerpo.field : null;
        const { mensaje } = errorDeApi(e);
        if (campo) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }

  protected alternarCambio(e: Equipo) {
    this.cambiandoId.set(this.cambiandoId() === e.id ? null : e.id);
  }

  protected cambiarEstado(e: Equipo, control: HTMLSelectElement) {
    const estado = control.value as EstadoEquipo;
    if (estado === e.status) return;
    if (estado === 'retired') {
      // Dar de baja es definitivo: se restablece el control y se pide confirmación antes de enviarlo.
      control.value = e.status;
      this.bajaPendiente.set(e);
      return;
    }
    this.enviarEstado(e, estado);
  }

  protected confirmarBaja() {
    const e = this.bajaPendiente();
    if (e) this.enviarEstado(e, 'retired');
    this.bajaPendiente.set(null);
  }

  private enviarEstado(e: Equipo, estado: EstadoEquipo) {
    this.error.set(null);
    this.cambiandoId.set(null);
    this.api.cambiarEstado(e.id, estado).subscribe({
      next: () => this.recargar(),
      error: (err: HttpErrorResponse) => {
        this.error.set(errorDeApi(err).mensaje);
        this.recargar();
      }
    });
  }

  private recargar() {
    this.cargando.set(true);
    this.api
      .listar({
        branchId: this.filtroSede() ?? undefined,
        status: this.filtroEstado() || undefined,
        category: this.filtroCategoria()
      })
      .subscribe({
        next: (datos) => {
          this.equipos.set(datos);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set('No se pudo cargar el equipo.');
          this.cargando.set(false);
        }
      });
  }
}
