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
import { EMPTY, expand, forkJoin, map, Observable, reduce } from 'rxjs';
import { ClientesService, ResumenCliente } from '../core/clientes.service';
import { Clase, ClasesService, FiltroClases } from '../core/clases.service';
import { errorDeApi } from '../core/establecimientos.service';
import {
  diaSemanaCorto,
  fechaEnZona,
  horaMinutoEnZona,
  instanteEnZona,
  lunesDe,
  rangoFechas,
  sumarDias
} from '../core/fechas-gimnasio';
import { AsignacionesService } from '../core/asignaciones.service';
import { PanelService } from '../core/panel.service';
import { Personal, PersonalService } from '../core/personal.service';
import { ReservasService } from '../core/reservas.service';
import { Sede, SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';

interface FormularioClase {
  name: string;
  description: string;
  branchId: number | null;
  trainerMemberId: number | null;
  /** «AAAA-MM-DD» y «HH:mm» en la zona horaria del gimnasio (no la del navegador). */
  fecha: string;
  hora: string;
  durationMinutes: number | string | null;
  capacity: number | string | null;
}

const TAMANO = 12;
const ZONA_POR_DEFECTO = 'America/Bogota';
/** Campos del formulario que pueden traer su propio error del API (400 y 409 con `field`). */
const CAMPOS_FORMULARIO = new Set([
  'name',
  'description',
  'branchId',
  'trainerMemberId',
  'startsAt',
  'durationMinutes',
  'capacity'
]);

type Vista = 'semana' | 'lista';

/** Instante ISO (UTC) de un valor «AAAA-MM-DDTHH:mm» o «AAAA-MM-DD» en la hora local del navegador. */
function aInstante(local: string, finDeDia = false): string {
  const fecha = local.length === 10 ? new Date(`${local}T${finDeDia ? '23:59:59' : '00:00:00'}`) : new Date(local);
  return fecha.toISOString();
}

/**
 * Clases por sede (US-29, US-30, US-31, US-32; FE-07). El Administrador las programa, edita y cancela desde una
 * vista de semana (mockup 20) o la lista; el Cliente reserva para sí; el Staff reserva a nombre de un cliente; el
 * Entrenador las consulta. Staff, Entrenador y Cliente conservan la lista de siempre: la semana es solo del Admin.
 */
@Component({
  selector: 'app-clases',
  imports: [FormsModule, DatePipe],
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
    .acciones-cabecera {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-12);
    }
    .vistas {
      display: inline-flex;
      gap: var(--espacio-1);
      margin: 0;
      padding: var(--espacio-1);
      list-style: none;
      background: color-mix(in srgb, var(--texto) 8%, var(--superficie));
      border-radius: var(--radio);
    }
    .vistas button,
    .navegar button {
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
    .vistas button[aria-pressed='true'] {
      background: var(--superficie);
      box-shadow: 0 1px 3px rgba(18, 21, 26, 0.18);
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
    .barra-semana {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
      margin-bottom: var(--espacio-3);
    }
    .barra-semana h2 {
      margin: 0;
      font-size: 1.125rem;
    }
    .navegar {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2);
    }
    .navegar button,
    .navegar select {
      min-height: 44px;
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .navegar select {
      padding: 0 var(--espacio-3);
    }
    .leyenda {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      align-items: center;
      margin: 0 0 var(--espacio-3);
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .semana {
      min-width: 720px;
      table-layout: fixed;
    }
    .semana th,
    .semana td {
      vertical-align: top;
    }
    .semana thead th:first-child {
      width: 72px;
    }
    .semana th[scope='row'] {
      width: 72px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .semana th.hoy {
      color: var(--texto);
      box-shadow: inset 0 -3px 0 var(--acento);
    }
    .semana td {
      padding: var(--espacio-2);
    }
    .celda {
      display: grid;
      gap: var(--espacio-1);
    }
    .clase {
      display: grid;
      gap: 2px;
      width: 100%;
      padding: var(--espacio-2) var(--espacio-12);
      font: inherit;
      font-size: 0.8125rem;
      text-align: left;
      color: var(--texto);
      background: color-mix(in srgb, var(--acento) 22%, var(--superficie));
      border: 1px solid color-mix(in srgb, var(--acento) 55%, var(--borde));
      border-radius: 10px;
    }
    button.clase {
      min-height: 44px;
      cursor: pointer;
    }
    .clase strong {
      font-size: 0.875rem;
    }
    .clase small {
      color: var(--texto-suave);
    }
    .clase.llena {
      background: var(--aviso-fondo);
      border-color: var(--aviso-borde);
    }
    .clase.cancelada {
      color: var(--texto-suave);
      background: transparent;
      border-style: dashed;
      border-color: var(--borde);
    }
    .clase.cancelada strong {
      text-decoration: line-through;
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
    .panel .doble {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--espacio-12);
    }
    @media (max-width: 1280px) {
      .cuerpo.con-panel {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      @if (esAdmin()) {
        <div class="nf-cabecera">
          <header>
            <p class="fecha">{{ subtitulo() }}</p>
            <h1 class="titulo-admin">Clases y horarios</h1>
          </header>
          <div class="acciones-cabecera">
            <ul class="vistas" aria-label="Vista de las clases">
              <li>
                <button type="button" [attr.aria-pressed]="vista() === 'semana'" (click)="elegirVista('semana')">Semana</button>
              </li>
              <li>
                <button type="button" [attr.aria-pressed]="vista() === 'lista'" (click)="elegirVista('lista')">Lista</button>
              </li>
            </ul>
            <button type="button" class="nf-boton" (click)="nueva($event)">Programar clase</button>
          </div>
        </div>
      } @else {
        <div class="nf-cabecera">
          <h1>{{ esEntrenador() ? 'Mis clases' : 'Clases' }}</h1>
        </div>
      }

      @if (esAdmin()) {
        @if (aviso()) {
          <p class="nf-ayuda" role="status">{{ aviso() }}</p>
        }
        @if (error()) {
          <p class="nf-alerta" role="alert">{{ error() }}</p>
        }
      }

      <div class="cuerpo" [class.con-panel]="panelAbierto()">
        <div>
          @if (enSemana()) {
            <div class="barra-semana">
              <h2>Semana del {{ rangoSemana() }}</h2>
              <div class="navegar">
                <button type="button" class="nf-boton-sec" (click)="moverSemana(-1)"><span aria-hidden="true">‹ </span>Semana anterior</button>
                <button type="button" class="nf-boton-sec" (click)="irAHoy()">Esta semana</button>
                <button type="button" class="nf-boton-sec" (click)="moverSemana(1)">Semana siguiente<span aria-hidden="true"> ›</span></button>
                <select
                  name="filtroSede"
                  aria-label="Sede"
                  [ngModel]="sedeFiltro()"
                  (ngModelChange)="filtrar({ sede: $event })"
                >
                  <option [ngValue]="null">Todas las sedes</option>
                  @for (s of sedes(); track s.id) {
                    <option [ngValue]="s.id">{{ s.name }}</option>
                  }
                </select>
              </div>
            </div>
            <p class="leyenda">
              <span class="nf-insignia aviso">Llena</span> sin cupos libres
              <span class="nf-insignia alerta">Cancelada</span> con sus reservas canceladas
            </p>
            @if (cargando()) {
              <p class="nf-ayuda" role="status">Cargando la semana…</p>
            } @else if (franjas().length === 0 && !error()) {
              <p class="nf-vacio">No hay clases esta semana. Programa una con «Programar clase».</p>
            } @else if (franjas().length > 0) {
              <div class="nf-tabla-envoltorio">
                <table class="nf-tabla semana">
                  <caption class="solo-lectores">Clases de la semana del {{ rangoSemana() }}</caption>
                  <thead>
                    <tr>
                      <th scope="col"><span class="solo-lectores">Hora</span></th>
                      @for (d of diasSemana(); track d.fecha) {
                        <th scope="col" [class.hoy]="d.esHoy" [attr.aria-current]="d.esHoy ? 'date' : null">{{ d.etiqueta }}</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (h of franjas(); track h) {
                      <tr>
                        <th scope="row">{{ h }}</th>
                        @for (d of diasSemana(); track d.fecha) {
                          <td>
                            <div class="celda">
                              @for (c of celda(d.fecha, h); track c.id) {
                                @if (c.status === 'cancelled') {
                                  <div class="clase cancelada">
                                    <strong>{{ c.name }}</strong>
                                    <small>{{ corto(c.trainerName) }}</small>
                                    <span class="nf-insignia alerta">Cancelada</span>
                                  </div>
                                } @else {
                                  <button
                                    type="button"
                                    class="clase"
                                    [class.llena]="c.freeSlots === 0"
                                    [attr.aria-label]="descripcion(c, d.etiqueta, h)"
                                    (click)="editar(c, $event)"
                                  >
                                    <strong>{{ c.name }}</strong>
                                    <small>{{ corto(c.trainerName) }}</small>
                                    @if (sedes().length > 1 && sedeFiltro() === null) {
                                      <small>{{ c.branchName }}</small>
                                    }
                                    <span>
                                      {{ c.confirmedBookings }}/{{ c.capacity }}
                                      @if (c.freeSlots === 0) {
                                        <span class="nf-insignia aviso">Llena</span>
                                      }
                                    </span>
                                  </button>
                                }
                              }
                            </div>
                          </td>
                        }
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            }
          } @else {
            <div class="nf-filtros">
              <label>
                Sede
                <select name="filtroSede" [ngModel]="sedeFiltro()" (ngModelChange)="filtrar({ sede: $event })">
                  <option [ngValue]="null">Todas</option>
                  @for (s of sedes(); track s.id) {
                    <option [ngValue]="s.id">{{ s.name }}</option>
                  }
                </select>
              </label>
              <label>
                Desde
                <input name="desde" type="date" [ngModel]="desde()" (ngModelChange)="filtrar({ desde: $event })" />
              </label>
              <label>
                Hasta
                <input name="hasta" type="date" [ngModel]="hasta()" (ngModelChange)="filtrar({ hasta: $event })" />
              </label>
              @if (esAdmin()) {
                <label>
                  Estado
                  <select name="filtroEstado" [ngModel]="estado()" (ngModelChange)="filtrar({ estado: $event })">
                    <option value="">Programadas</option>
                    <option value="cancelled">Canceladas</option>
                  </select>
                </label>
              }
            </div>

            @if (!esAdmin()) {
              @if (aviso()) {
                <p class="nf-ayuda" role="status">{{ aviso() }}</p>
              }
              @if (error()) {
                <p class="nf-alerta" role="alert">{{ error() }}</p>
              }
            }

            @if (cargando()) {
              <p class="nf-ayuda">Cargando…</p>
            } @else if (clases().length === 0) {
              <p class="nf-vacio">No hay clases para este filtro.</p>
            } @else {
              <table class="nf-tabla">
                <thead>
                  <tr>
                    <th>Clase</th>
                    <th>Sede</th>
                    <th>Entrenador</th>
                    <th>Cuándo</th>
                    <th>Cupos</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of clases(); track c.id) {
                    <tr>
                      <td>
                        <strong>{{ c.name }}</strong>
                        @if (c.status === 'cancelled') {
                          <span class="nf-insignia alerta">Cancelada</span>
                        }
                      </td>
                      <td>{{ c.branchName }}</td>
                      <td>{{ c.trainerName ?? '—' }}</td>
                      <td>{{ c.startsAt | date: 'EEE dd/MM HH:mm' }} · {{ c.durationMinutes }} min</td>
                      <td>{{ c.confirmedBookings }}/{{ c.capacity }}</td>
                      <td class="nf-acciones">
                        @if (c.status === 'scheduled') {
                          @if (esCliente()) {
                            <button type="button" class="nf-boton-sec" [disabled]="c.freeSlots === 0" (click)="reservarPropia(c)">
                              {{ c.freeSlots === 0 ? 'Sin cupos' : 'Reservar' }}
                            </button>
                          }
                          @if (esStaff()) {
                            <button type="button" class="nf-boton-sec" (click)="abrirReservaStaff(c, $event)">Reservar a un cliente</button>
                          }
                          @if (esAdmin()) {
                            <button type="button" class="nf-boton-sec" (click)="editar(c, $event)">Editar</button>
                            <button type="button" class="nf-boton-sec" (click)="pedirCancelacion(c, $event)">Cancelar clase</button>
                          }
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
              @if (paginas() > 1) {
                <div class="nf-acciones">
                  <button type="button" class="nf-boton-sec" [disabled]="pagina() === 0" (click)="irAPagina(pagina() - 1)">Anterior</button>
                  <span class="nf-ayuda">Página {{ pagina() + 1 }} de {{ paginas() }}</span>
                  <button type="button" class="nf-boton-sec" [disabled]="pagina() + 1 >= paginas()" (click)="irAPagina(pagina() + 1)">Siguiente</button>
                </div>
              }
            }
          }
        </div>

        @if (panelAbierto()) {
          <aside #panel class="panel" role="dialog" aria-modal="false" aria-labelledby="titulo-panel" tabindex="-1">
            @if (formulario(); as f) {
              <form (ngSubmit)="guardar()" novalidate>
                <h2 id="titulo-panel">{{ editandoId() === null ? 'Programar clase' : 'Editar clase' }}</h2>
                <label class="nf-campo">
                  Nombre
                  <input class="nf-entrada" name="name" [(ngModel)]="f.name" />
                </label>
                @if (errores()['name']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['name'] }}</p>
                }
                <label class="nf-campo">
                  Entrenador
                  <select class="nf-entrada" name="trainerMemberId" [(ngModel)]="f.trainerMemberId">
                    <option [ngValue]="null">Sin asignar</option>
                    @for (t of entrenadores(); track t.memberId) {
                      <option [ngValue]="t.memberId">{{ t.firstName }} {{ t.lastName }}</option>
                    }
                  </select>
                </label>
                @if (errores()['trainerMemberId']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['trainerMemberId'] }}</p>
                }
                <label class="nf-campo">
                  Sede
                  <select class="nf-entrada" name="branchId" [(ngModel)]="f.branchId">
                    <option [ngValue]="null">Selecciona…</option>
                    @for (s of sedesActivas(); track s.id) {
                      <option [ngValue]="s.id">{{ s.name }}</option>
                    }
                  </select>
                </label>
                @if (errores()['branchId']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['branchId'] }}</p>
                }
                <div class="doble">
                  <label class="nf-campo">
                    Fecha
                    <input class="nf-entrada" name="fecha" type="date" [(ngModel)]="f.fecha" />
                  </label>
                  <label class="nf-campo">
                    Hora
                    <input class="nf-entrada" name="hora" type="time" [(ngModel)]="f.hora" />
                  </label>
                </div>
                @if (errores()['startsAt']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['startsAt'] }}</p>
                }
                <div class="doble">
                  <label class="nf-campo">
                    Minutos
                    <input class="nf-entrada" name="durationMinutes" type="number" min="1" [(ngModel)]="f.durationMinutes" />
                  </label>
                  <label class="nf-campo">
                    Cupo máximo
                    <input class="nf-entrada" name="capacity" type="number" min="1" [(ngModel)]="f.capacity" />
                  </label>
                </div>
                @if (errores()['durationMinutes']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['durationMinutes'] }}</p>
                }
                @if (errores()['capacity']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['capacity'] }}</p>
                }
                <label class="nf-campo">
                  Descripción (opcional)
                  <textarea class="nf-entrada" name="description" rows="2" [(ngModel)]="f.description"></textarea>
                </label>
                @if (errores()['description']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['description'] }}</p>
                }
                <p class="nf-ayuda">Sin repetición: cada clase se programa por fecha. La hora es la del gimnasio ({{ zona() }}).</p>
                @if (errorGeneral()) {
                  <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
                }
                <div class="nf-acciones">
                  <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar</button>
                  <button type="button" class="nf-boton-sec" (click)="cerrarPanel()">Cancelar</button>
                  @if (claseEnEdicion(); as c) {
                    <button type="button" class="nf-boton-sec nf-boton-peligro" (click)="pedirCancelacion(c)">
                      Cancelar esta clase
                    </button>
                  }
                </div>
              </form>
            }
            @if (cancelando(); as c) {
              <form (ngSubmit)="cancelarClase()" novalidate>
                <h2 id="titulo-panel">Cancelar «{{ c.clase.name }}»</h2>
                <p class="nf-ayuda">
                  Se cancelan también las {{ c.clase.confirmedBookings }} reservas confirmadas. Avisa a los clientes: el sistema no envía notificaciones.
                </p>
                <label class="nf-campo">
                  Motivo (opcional)
                  <textarea class="nf-entrada" name="motivoClase" rows="2" [(ngModel)]="c.motivo"></textarea>
                </label>
                @if (errorCancelacion()) {
                  <p class="nf-error-campo" role="alert">{{ errorCancelacion() }}</p>
                }
                <div class="nf-acciones">
                  <button type="submit" class="nf-boton" [disabled]="guardando()">Confirmar cancelación</button>
                  <button type="button" class="nf-boton-sec" (click)="cerrarPanel()">Volver</button>
                </div>
              </form>
            }
          </aside>
        }
      </div>

      @if (reservaStaff(); as r) {
        <form class="nf-tarjeta" (ngSubmit)="reservarParaCliente()" novalidate role="region" [attr.aria-label]="'Reservar ' + r.clase.name">
          <h2>Reservar «{{ r.clase.name }}»</h2>
          <div class="nf-rejilla">
            <label>
              Buscar cliente (nombre o documento)
              <input #campoReserva name="busquedaCliente" [(ngModel)]="r.busqueda" (input)="buscarClientes(r.busqueda)" />
            </label>
            <label>
              Cliente
              <select name="clienteReserva" [(ngModel)]="r.memberId">
                <option [ngValue]="null">Selecciona…</option>
                @for (c of clientes(); track c.memberId) {
                  <option [ngValue]="c.memberId" [disabled]="c.membershipStatus !== 'active'">
                    {{ c.firstName }} {{ c.lastName }} · {{ c.documentNumber }}{{ c.membershipStatus !== 'active' ? ' · sin membresía vigente' : '' }}
                  </option>
                }
              </select>
            </label>
          </div>
          <p class="nf-ayuda">Solo se puede reservar a clientes con membresía vigente; renueva la de quien no la tenga desde Clientes.</p>
          @if (errorReserva()) {
            <p class="nf-error-campo" role="alert">{{ errorReserva() }}</p>
          }
          <div class="nf-acciones">
            <button type="submit" class="nf-boton" [disabled]="guardando()">Confirmar reserva</button>
            <button type="button" class="nf-boton-sec" (click)="cerrarReserva()">Volver</button>
          </div>
        </form>
      }
    </section>
  `
})
export class ClasesComponent implements OnInit {
  private readonly api = inject(ClasesService);
  private readonly reservasApi = inject(ReservasService);
  private readonly sedesApi = inject(SedesService);
  private readonly personalApi = inject(PersonalService);
  private readonly asignacionesApi = inject(AsignacionesService);
  private readonly clientesApi = inject(ClientesService);
  private readonly panelApi = inject(PanelService);
  private readonly sesion = inject(SessionService);
  private readonly injector = inject(Injector);
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly campoReserva = viewChild<ElementRef<HTMLInputElement>>('campoReserva');

  protected readonly esAdmin = computed(() => this.sesion.roles().includes('admin'));
  protected readonly esStaff = computed(() => this.sesion.roles().includes('staff'));
  protected readonly esCliente = computed(() => this.sesion.roles().includes('client'));
  /** Entrenador sin rol de gestión: ve solo sus clases («Mis clases»). */
  protected readonly esEntrenador = computed(
    () => this.sesion.roles().includes('trainer') && !this.esAdmin() && !this.esStaff()
  );
  /** Su memberId, de GET /trainers (el Entrenador solo se ve a sí mismo); filtra el listado por trainerMemberId. */
  private miMemberId: number | null = null;

  protected readonly clases = signal<Clase[]>([]);
  protected readonly sedes = signal<Sede[]>([]);
  protected readonly sedesActivas = computed(() => this.sedes().filter((s) => s.active));
  protected readonly entrenadores = signal<Personal[]>([]);
  protected readonly clientes = signal<ResumenCliente[]>([]);
  protected readonly total = signal(0);
  protected readonly pagina = signal(0);
  protected readonly paginas = computed(() => Math.ceil(this.total() / TAMANO));
  protected readonly sedeFiltro = signal<number | null>(null);
  protected readonly desde = signal(new Date().toLocaleDateString('en-CA'));
  protected readonly hasta = signal('');
  protected readonly estado = signal<'' | 'cancelled'>('');
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);

  protected readonly formulario = signal<FormularioClase | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly claseEnEdicion = signal<Clase | null>(null);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);

  protected readonly reservaStaff = signal<{ clase: Clase; busqueda: string; memberId: number | null } | null>(null);
  protected readonly errorReserva = signal<string | null>(null);
  protected readonly cancelando = signal<{ clase: Clase; motivo: string } | null>(null);
  protected readonly errorCancelacion = signal<string | null>(null);

  // ---- Vista de semana (solo Administrador) ----
  protected readonly vista = signal<Vista>('semana');
  protected readonly enSemana = computed(() => this.esAdmin() && this.vista() === 'semana');
  protected readonly zona = signal(ZONA_POR_DEFECTO);
  protected readonly hoy = signal(fechaEnZona(new Date(), ZONA_POR_DEFECTO));
  protected readonly lunes = signal(lunesDe(fechaEnZona(new Date(), ZONA_POR_DEFECTO)));
  protected readonly semana = signal<Clase[]>([]);
  protected readonly panelAbierto = computed(
    () => this.esAdmin() && (this.formulario() !== null || this.cancelando() !== null)
  );

  protected readonly subtitulo = computed(() => {
    const nombre = this.sesion.establecimiento()?.name ?? '';
    const sede = this.sedes().find((s) => s.id === this.sedeFiltro());
    return [nombre, sede?.name].filter(Boolean).join(' · ');
  });

  protected readonly diasSemana = computed(() => {
    const lunes = this.lunes();
    const hayDomingo = this.semana().some((c) => fechaEnZona(c.startsAt, this.zona()) === sumarDias(lunes, 6));
    return Array.from({ length: hayDomingo ? 7 : 6 }, (_, i) => {
      const fecha = sumarDias(lunes, i);
      return { fecha, etiqueta: diaSemanaCorto(fecha), esHoy: fecha === this.hoy() };
    });
  });
  protected readonly rangoSemana = computed(() => {
    // Siempre lunes a domingo: las columnas omiten el domingo sin clases, pero la semana (y «hoy») lo incluyen.
    return rangoFechas(this.lunes(), sumarDias(this.lunes(), 6));
  });
  protected readonly franjas = computed(() =>
    [...new Set(this.semana().map((c) => horaMinutoEnZona(c.startsAt, this.zona())))].sort()
  );
  private readonly celdas = computed(() => {
    const mapa = new Map<string, Clase[]>();
    for (const c of this.semana()) {
      const clave = `${fechaEnZona(c.startsAt, this.zona())}|${horaMinutoEnZona(c.startsAt, this.zona())}`;
      mapa.set(clave, [...(mapa.get(clave) ?? []), c]);
    }
    return mapa;
  });

  private disparador: HTMLElement | null = null;
  private primeraCarga = true;

  ngOnInit() {
    this.sedesApi.listar().subscribe((s) => this.sedes.set(s));
    if (this.esAdmin()) {
      // La zona y el «hoy» son los del gimnasio (GET /dashboard/gym); si falla se usa la zona por defecto.
      const iniciar = (zona: string, hoy: string) => {
        this.zona.set(zona);
        this.hoy.set(hoy);
        this.lunes.set(lunesDe(hoy));
        this.cargarSemana();
      };
      this.panelApi.gimnasio().subscribe({
        next: (g) => iniciar(g.timezone, g.date),
        error: () => iniciar(ZONA_POR_DEFECTO, fechaEnZona(new Date(), ZONA_POR_DEFECTO))
      });
    } else if (this.esEntrenador()) {
      this.asignacionesApi.entrenadores().subscribe({
        next: (t) => {
          this.miMemberId = t[0]?.memberId ?? null;
          this.recargar();
        },
        error: () => this.error.set('No se pudieron cargar tus clases.')
      });
    } else {
      this.recargar();
    }
  }

  @HostListener('document:keydown.escape')
  protected alEscape() {
    if (this.panelAbierto()) this.cerrarPanel();
  }

  protected filtrar(cambio: { sede?: number | null; desde?: string; hasta?: string; estado?: '' | 'cancelled' }) {
    if (cambio.sede !== undefined) this.sedeFiltro.set(cambio.sede);
    if (cambio.desde !== undefined) this.desde.set(cambio.desde);
    if (cambio.hasta !== undefined) this.hasta.set(cambio.hasta);
    if (cambio.estado !== undefined) this.estado.set(cambio.estado);
    this.pagina.set(0);
    this.refrescar();
  }

  protected irAPagina(pagina: number) {
    this.pagina.set(pagina);
    this.recargar();
  }

  // ---- Administrador: semana ------------------------------------------------------------------

  protected elegirVista(vista: Vista) {
    if (vista === this.vista()) return;
    this.vista.set(vista);
    this.refrescar();
  }

  protected moverSemana(semanas: number) {
    this.lunes.set(sumarDias(this.lunes(), semanas * 7));
    this.cargarSemana();
  }

  protected irAHoy() {
    this.lunes.set(lunesDe(this.hoy()));
    this.cargarSemana();
  }

  protected celda(fecha: string, hora: string): Clase[] {
    return this.celdas().get(`${fecha}|${hora}`) ?? [];
  }

  /** «Diego P.» para la celda del horario. */
  protected corto(nombre: string | null): string {
    if (!nombre) return 'Sin entrenador';
    const [primero, ...resto] = nombre.trim().split(/\s+/);
    return resto.length ? `${primero} ${resto[resto.length - 1].charAt(0)}.` : primero;
  }

  protected descripcion(c: Clase, dia: string, hora: string): string {
    const llena = c.freeSlots === 0 ? ', llena' : '';
    return `${c.name}, ${dia} a las ${hora}, ${c.confirmedBookings} de ${c.capacity} cupos${llena}. Abrir para editar`;
  }

  private cargarSemana() {
    this.cargando.set(true);
    this.error.set(null);
    const desde = instanteEnZona(this.lunes(), '00:00', this.zona()).toISOString();
    const hasta = instanteEnZona(sumarDias(this.lunes(), 7), '00:00', this.zona()).toISOString();
    const base: FiltroClases = {
      ...(this.sedeFiltro() !== null ? { branchId: this.sedeFiltro() as number } : {}),
      from: desde,
      to: hasta
    };
    // El API pagina de a 50; programadas y canceladas se piden por separado para dibujar ambas en la semana.
    forkJoin([this.todas({ ...base, status: 'scheduled' }), this.todas({ ...base, status: 'cancelled' })]).subscribe({
      next: ([programadas, canceladas]) => {
        this.semana.set(
          [...programadas, ...canceladas].sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id - b.id)
        );
        this.cargando.set(false);
        // Primera carga con la semana vacía: se abre en la primera semana que sí tenga clases (H08).
        if (this.primeraCarga) {
          this.primeraCarga = false;
          if (programadas.length + canceladas.length === 0) this.saltarAPrimeraSemanaConClases();
        }
      },
      error: () => {
        this.semana.set([]);
        this.error.set('No se pudo cargar la semana.');
        this.cargando.set(false);
      }
    });
  }

  private saltarAPrimeraSemanaConClases() {
    const from = instanteEnZona(this.hoy(), '00:00', this.zona()).toISOString();
    this.api.listar({ from, status: 'scheduled', page: 0, size: 1 }).subscribe({
      next: (p) => {
        const primera = p.content[0];
        if (!primera) return;
        const lunes = lunesDe(fechaEnZona(primera.startsAt, this.zona()));
        if (lunes === this.lunes()) return;
        this.lunes.set(lunes);
        this.cargarSemana();
      }
    });
  }

  /** Recorre todas las páginas del filtro (con tope de 10 páginas de 50 clases). */
  private todas(filtro: FiltroClases): Observable<Clase[]> {
    const pedir = (page: number) => this.api.listar({ ...filtro, page, size: 50 });
    return pedir(0).pipe(
      expand((p) => (p.page + 1 < p.totalPages && p.page < 9 ? pedir(p.page + 1) : EMPTY)),
      map((p) => p.content),
      reduce((todas, pagina) => [...todas, ...pagina], [] as Clase[])
    );
  }

  private refrescar() {
    if (this.enSemana()) this.cargarSemana();
    else this.recargar();
  }

  // ---- Administrador: programar, editar y cancelar -------------------------------------------

  protected nueva(evento?: Event) {
    this.abrir(
      null,
      null,
      {
        name: '',
        description: '',
        branchId: this.sedeFiltro(),
        trainerMemberId: null,
        fecha: this.hoy(),
        hora: '',
        durationMinutes: 60,
        capacity: 20
      },
      evento
    );
  }

  protected editar(c: Clase, evento?: Event) {
    this.abrir(
      c.id,
      c,
      {
        name: c.name,
        description: c.description ?? '',
        branchId: c.branchId,
        trainerMemberId: c.trainerMemberId,
        fecha: fechaEnZona(c.startsAt, this.zona()),
        hora: horaMinutoEnZona(c.startsAt, this.zona()),
        durationMinutes: c.durationMinutes,
        capacity: c.capacity
      },
      evento
    );
  }

  private abrir(id: number | null, clase: Clase | null, datos: FormularioClase, evento?: Event) {
    this.disparador = (evento?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.cancelando.set(null);
    this.editandoId.set(id);
    this.claseEnEdicion.set(clase);
    this.errores.set({});
    this.errorGeneral.set(null);
    this.aviso.set(null);
    this.formulario.set(datos);
    this.personalApi.entrenadoresActivos().subscribe((p) => this.entrenadores.set(p));
    this.enfocarPanel();
  }

  protected cerrarPanel() {
    this.formulario.set(null);
    this.cancelando.set(null);
    this.claseEnEdicion.set(null);
    const destino = this.disparador;
    this.disparador = null;
    if (destino?.isConnected) destino.focus();
  }

  private enfocarPanel() {
    afterNextRender(() => this.panelRef()?.nativeElement.focus(), { injector: this.injector });
  }

  protected guardar() {
    const f = this.formulario();
    if (!f) return;
    if (f.branchId === null || !f.fecha || !f.hora) {
      this.errores.set({
        ...(f.branchId === null ? { branchId: 'Selecciona una sede' } : {}),
        ...(!f.fecha || !f.hora ? { startsAt: 'La fecha y la hora de inicio son obligatorias' } : {})
      });
      return;
    }
    const datos = {
      name: f.name,
      description: f.description,
      branchId: f.branchId,
      trainerMemberId: f.trainerMemberId,
      startsAt: instanteEnZona(f.fecha, f.hora, this.zona()).toISOString(),
      durationMinutes: f.durationMinutes as number,
      capacity: f.capacity as number
    };
    const id = this.editandoId();
    this.guardando.set(true);
    this.errores.set({});
    this.errorGeneral.set(null);
    (id === null ? this.api.crear(datos) : this.api.editar(id, datos)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.cerrarPanel();
        // La vista salta a la semana de la clase guardada para que se vea que quedó (G07).
        this.lunes.set(lunesDe(f.fecha));
        this.aviso.set(`Clase «${f.name}» ${id === null ? 'programada' : 'actualizada'}.`);
        this.refrescar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        // 400 y 409 (TRAINER_OVERLAP, CAPACITY_BELOW_BOOKINGS, CLASS_HAS_BOOKINGS…) salen junto a su campo si el API lo manda.
        const cuerpo = e.error as { field?: string } | null;
        const campo = cuerpo?.field && CAMPOS_FORMULARIO.has(cuerpo.field) ? cuerpo.field : null;
        const { mensaje } = errorDeApi(e);
        if (campo) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }

  protected pedirCancelacion(clase: Clase, evento?: Event) {
    if (evento) this.disparador = evento.currentTarget as HTMLElement;
    this.errorCancelacion.set(null);
    this.formulario.set(null);
    this.cancelando.set({ clase, motivo: '' });
    this.enfocarPanel();
  }

  protected cancelarClase() {
    const c = this.cancelando();
    if (!c) return;
    this.guardando.set(true);
    this.api.cancelar(c.clase.id, c.motivo).subscribe({
      next: () => {
        this.guardando.set(false);
        this.cerrarPanel();
        this.aviso.set(`Clase «${c.clase.name}» cancelada.`);
        this.refrescar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.errorCancelacion.set(errorDeApi(e).mensaje);
      }
    });
  }

  // ---- Reservas ----------------------------------------------------------------------------

  protected reservarPropia(c: Clase) {
    this.error.set(null);
    this.aviso.set(null);
    this.reservasApi.reservar(c.id).subscribe({
      next: () => {
        this.aviso.set(`Reservaste «${c.name}».`);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  protected abrirReservaStaff(clase: Clase, evento?: Event) {
    this.disparador = (evento?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.errorReserva.set(null);
    this.aviso.set(null);
    this.reservaStaff.set({ clase, busqueda: '', memberId: null });
    this.buscarClientes('');
    // El formulario queda debajo de la tabla: se lleva a la vista y el foco al primer campo.
    afterNextRender(
      () => {
        const campo = this.campoReserva()?.nativeElement;
        campo?.scrollIntoView({ block: 'center' });
        campo?.focus({ preventScroll: true });
      },
      { injector: this.injector }
    );
  }

  protected cerrarReserva() {
    this.reservaStaff.set(null);
    const destino = this.disparador;
    this.disparador = null;
    if (destino?.isConnected) destino.focus();
  }

  protected buscarClientes(q: string) {
    this.clientesApi.listar({ q, active: true, size: 20 }).subscribe((p) => this.clientes.set(p.content));
  }

  protected reservarParaCliente() {
    const r = this.reservaStaff();
    if (!r) return;
    if (r.memberId === null) {
      this.errorReserva.set('Selecciona un cliente');
      return;
    }
    this.guardando.set(true);
    this.reservasApi.reservar(r.clase.id, r.memberId).subscribe({
      next: (reserva) => {
        this.guardando.set(false);
        this.reservaStaff.set(null);
        this.aviso.set(`Reserva confirmada para ${reserva.memberName} en «${r.clase.name}».`);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.errorReserva.set(errorDeApi(e).mensaje);
      }
    });
  }

  private recargar() {
    this.cargando.set(true);
    this.api
      .listar({
        ...(this.sedeFiltro() !== null ? { branchId: this.sedeFiltro() as number } : {}),
        ...(this.miMemberId !== null ? { trainerMemberId: this.miMemberId } : {}),
        ...(this.desde() ? { from: aInstante(this.desde()) } : {}),
        ...(this.hasta() ? { to: aInstante(this.hasta(), true) } : {}),
        ...(this.estado() ? { status: this.estado() as 'cancelled' } : {}),
        page: this.pagina(),
        size: TAMANO
      })
      .subscribe({
        next: (r) => {
          this.clases.set(r.content);
          this.total.set(r.totalElements);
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
