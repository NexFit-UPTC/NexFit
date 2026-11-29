import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AsistenciaService, Ingreso } from '../core/asistencia.service';
import { ClientesService, ResumenCliente } from '../core/clientes.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ETIQUETA_ESTADO, Membresia, MembresiasService } from '../core/membresias.service';
import { Sede, SedesService } from '../core/sedes.service';

const ZONA = 'America/Bogota';
const DIA_MS = 86_400_000;
const RECIENTES = 8;

function aMs(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/**
 * Recepción · Registrar entrada (mockup 16): el Staff busca al cliente por documento o nombre, ve su membresía,
 * registra la entrada y la salida, y consulta quién está dentro. No hay QR ni aforo máximo (fase 2).
 */
@Component({
  selector: 'app-recepcion',
  imports: [DatePipe, FormsModule, RouterLink],
  styles: `
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .columna {
      display: grid;
      gap: var(--espacio-3);
      min-width: 0;
    }
    .encabezado {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-2);
    }
    .encabezado h2 {
      margin: 0;
    }
    .campo {
      display: grid;
      gap: var(--espacio-1);
      margin-top: var(--espacio-3);
      font-size: 0.875rem;
      font-weight: 600;
    }
    .campo input,
    .campo select {
      width: 100%;
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .campo input:focus-visible,
    .campo select:focus-visible {
      outline: 2px solid var(--texto);
      outline-offset: 2px;
    }
    .resultados,
    .lista {
      display: grid;
      gap: var(--espacio-2);
      margin: var(--espacio-3) 0 0;
      padding: 0;
      list-style: none;
    }
    .persona {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: var(--espacio-12);
      align-items: center;
    }
    .persona strong,
    .persona .nf-ayuda {
      display: block;
    }
    .resultados button.persona {
      width: 100%;
      min-height: 56px;
      padding: var(--espacio-2) var(--espacio-12);
      font: inherit;
      text-align: left;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      cursor: pointer;
    }
    .resultados button.persona:hover {
      border-color: var(--texto);
    }
    .ficha {
      display: grid;
      gap: var(--espacio-3);
      margin-top: var(--espacio-3);
      padding: var(--espacio-3);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .membresia {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--espacio-3);
      margin: 0;
    }
    .membresia dt {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .membresia dd {
      margin: 0;
      font-weight: 700;
    }
    .confirmacion {
      display: flex;
      align-items: center;
      gap: var(--espacio-2);
      margin-top: var(--espacio-3);
      padding: var(--espacio-12) var(--espacio-3);
      font-weight: 600;
      color: var(--exito);
      background: var(--exito-fondo);
      border: 1px solid var(--exito-borde);
      border-radius: var(--radio);
    }
    .dentro {
      display: flex;
      align-items: baseline;
      gap: var(--espacio-12);
      margin-top: var(--espacio-3);
    }
    .dentro .numero {
      font-family: var(--fuente-titulo);
      font-size: 3rem;
      font-weight: 700;
      line-height: 1;
      font-variant-numeric: tabular-nums;
    }
    .acciones-rapidas {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--espacio-3);
    }
    .acciones-rapidas a {
      display: grid;
      gap: var(--espacio-1);
      min-height: 44px;
      padding: var(--espacio-3);
      color: var(--texto);
      text-decoration: none;
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande, 20px);
      box-shadow: var(--sombra);
    }
    .acciones-rapidas a:hover {
      border-color: var(--texto);
    }
    .acciones-rapidas .nf-ayuda {
      font-weight: 400;
    }
    @media (max-width: 1100px) {
      .cuerpo {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 560px) {
      .acciones-rapidas,
      .membresia {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Recepción</h1>
      </div>
      <div class="cuerpo">
        <div class="columna">
          <section class="nf-tarjeta" aria-labelledby="registrar-entrada">
            <div class="encabezado">
              <h2 id="registrar-entrada">Registrar entrada</h2>
            </div>
            @if (sedesActivas().length > 1) {
              <label class="campo">
                Sede
                <select name="sede" [ngModel]="sedeId()" (ngModelChange)="sedeId.set($event)">
                  @for (s of sedesActivas(); track s.id) {
                    <option [ngValue]="s.id">{{ s.name }}</option>
                  }
                </select>
              </label>
            }
            <label class="campo">
              Número de documento o nombre
              <input type="search" autocomplete="off" placeholder="Número de documento o nombre" [ngModel]="busqueda()" (ngModelChange)="buscar($event)" (keydown.enter)="confirmarConEnter($event)" />
            </label>
            @if (errorBusqueda()) {
              <p class="nf-error-campo" role="alert">{{ errorBusqueda() }}</p>
            }
            @if (!seleccionado()) {
              @if (buscando()) {
                <p class="nf-ayuda" role="status">Buscando…</p>
              } @else if (busqueda().trim() && resultados().length === 0 && !errorBusqueda()) {
                @if (motivoVacio() === 'inactivo') {
                  <p class="nf-vacio">Existe un cliente con ese dato, pero su afiliación a este gimnasio está inactiva. Reactívala desde Clientes para registrar su entrada.</p>
                } @else {
                  <p class="nf-vacio">No existe un cliente con ese documento o nombre en este gimnasio. Si es nuevo, afíliale desde Clientes.</p>
                }
              } @else if (resultados().length > 0) {
                <ul class="resultados" aria-label="Resultados de la búsqueda">
                  @for (c of resultados(); track c.memberId) {
                    <li>
                      <button type="button" class="persona" (click)="elegir(c)">
                        <span class="nf-avatar" aria-hidden="true">{{ iniciales(c) }}</span>
                        <span>
                          <strong>{{ c.firstName }} {{ c.lastName }}</strong>
                          <span class="nf-ayuda">{{ c.documentType }} {{ c.documentNumber }}</span>
                        </span>
                        @if (c.membershipStatus === 'active') {
                          <span class="nf-insignia exito">Membresía activa</span>
                        } @else {
                          <span class="nf-insignia aviso">Sin membresía vigente</span>
                        }
                      </button>
                    </li>
                  }
                </ul>
              } @else if (!busqueda().trim()) {
                <p class="nf-ayuda">Escribe el documento o el nombre del cliente para registrar su entrada.</p>
              }
            }
            @if (seleccionado(); as c) {
              <div class="ficha">
                <div class="persona">
                  <span class="nf-avatar" aria-hidden="true">{{ iniciales(c) }}</span>
                  <span>
                    <strong>{{ c.firstName }} {{ c.lastName }}</strong>
                    <span class="nf-ayuda">{{ c.documentType }} {{ c.documentNumber }}</span>
                  </span>
                  <button type="button" class="nf-boton-sec" (click)="limpiar()">Cambiar</button>
                </div>
                @if (cargandoMembresia()) {
                  <p class="nf-ayuda" role="status">Consultando membresía…</p>
                } @else if (errorMembresia()) {
                  <p class="nf-alerta" role="alert">{{ errorMembresia() }}</p>
                } @else if (membresia(); as m) {
                  <dl class="membresia">
                    <div>
                      <dt>Plan</dt>
                      <dd>{{ m.planName }}</dd>
                    </div>
                    <div>
                      <dt>{{ m.effectiveStatus === 'current' ? 'Vence' : 'Estado' }}</dt>
                      <dd>
                        @if (m.effectiveStatus === 'current') {
                          {{ m.endDate | date: 'd MMM' }} · {{ diasRestantes(m) }} {{ diasRestantes(m) === 1 ? 'día' : 'días' }}
                        } @else {
                          {{ etiquetaEstado[m.effectiveStatus] }} · {{ m.endDate | date: 'd MMM yyyy' }}
                        }
                      </dd>
                    </div>
                  </dl>
                  <p>
                    <span class="nf-insignia" [class.exito]="m.effectiveStatus === 'current'" [class.aviso]="m.effectiveStatus !== 'current'">
                      {{ m.effectiveStatus === 'current' ? 'Membresía activa' : 'Membresía ' + etiquetaEstado[m.effectiveStatus].toLowerCase() }}
                    </span>
                  </p>
                } @else {
                  <p class="nf-alerta" role="alert">Este cliente no tiene membresía. Contrátale un plan desde Clientes antes de registrar su entrada.</p>
                }
                @if (entrada(); as i) {
                  <div class="confirmacion" role="status">
                    Entrada registrada · {{ i.checkInAt | date: 'HH:mm' : '-0500' }} · {{ i.branchName }}
                  </div>
                } @else {
                  @if (!cargandoMembresia() && !errorMembresia() && membresia() && !puedeEntrar()) {
                    <p class="nf-alerta" role="alert">
                      La membresía de este cliente no está vigente, así que no se puede registrar su entrada.
                      <a routerLink="/clientes">Renovar en Clientes</a>.
                    </p>
                  }
                  <button type="button" class="nf-boton" [disabled]="registrando() || cargandoMembresia() || !puedeEntrar()" (click)="registrar()">
                    {{ registrando() ? 'Registrando…' : 'Registrar entrada' }}
                  </button>
                }
                @if (errorRegistro()) {
                  <p class="nf-alerta" role="alert">
                    {{ conPunto(errorRegistro()) }}
                    <a routerLink="/clientes">Renovar o contratar en Clientes</a>.
                  </p>
                }
              </div>
            }
          </section>

          <div class="acciones-rapidas">
            <a routerLink="/clientes" [queryParams]="{ afiliar: 1 }">
              <strong>Afiliar cliente</strong>
              <span class="nf-ayuda">Busca por documento</span>
            </a>
            <a routerLink="/clientes">
              <strong>Renovar membresía</strong>
              <span class="nf-ayuda">Desde la lista de clientes</span>
            </a>
          </div>
        </div>

        <div class="columna">
          <section class="nf-tarjeta" aria-labelledby="dentro-ahora">
            <div class="encabezado">
              <h2 id="dentro-ahora">En el gimnasio ahora</h2>
            </div>
            @if (cargandoAbiertas()) {
              <p class="nf-ayuda" role="status">Cargando…</p>
            } @else if (errorAbiertas()) {
              <p class="nf-alerta" role="alert">{{ errorAbiertas() }}</p>
            } @else {
              <div class="dentro">
                <span class="numero">{{ abiertas().length }}</span>
                <span>
                  {{ abiertas().length === 1 ? 'persona con entrada abierta' : 'personas con entrada abierta' }}
                  @if (sedesActivas().length > 1) {
                    <br />
                    <span class="nf-ayuda">{{ resumenSedes() }}</span>
                  }
                </span>
              </div>
              @if (abiertas().length > 0) {
                <p>
                  <button type="button" class="nf-boton-sec" [attr.aria-expanded]="verQuien()" (click)="verQuien.set(!verQuien())">
                    {{ verQuien() ? 'Ocultar quién está' : 'Ver quién está' }}
                  </button>
                </p>
                @if (verQuien()) {
                  <ul class="lista" aria-label="Personas dentro">
                    @for (i of abiertas(); track i.id) {
                      <li>
                        <strong>{{ i.memberName }}</strong>
                        <span class="nf-ayuda"> · {{ i.branchName }} · desde {{ i.checkInAt | date: 'HH:mm' : '-0500' }}</span>
                      </li>
                    }
                  </ul>
                }
              }
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="entradas-recientes">
            <div class="encabezado">
              <h2 id="entradas-recientes">Entradas recientes</h2>
              <a class="nf-boton-sec" routerLink="/asistencia" [queryParams]="{ historial: 1 }">Ver historial</a>
            </div>
            @if (errorSalida()) {
              <p class="nf-alerta" role="alert">{{ errorSalida() }}</p>
            }
            @if (cargandoHoy()) {
              <p class="nf-ayuda" role="status">Cargando…</p>
            } @else if (errorHoy()) {
              <p class="nf-alerta" role="alert">{{ errorHoy() }}</p>
            } @else if (recientes().length === 0) {
              <p class="nf-vacio">Hoy todavía no hay entradas.</p>
            } @else {
              <ul class="lista">
                @for (i of recientes(); track i.id) {
                  <li class="persona">
                    <span class="nf-avatar" aria-hidden="true">{{ inicialesNombre(i.memberName) }}</span>
                    <span>
                      <strong>{{ i.memberName }}</strong>
                      <span class="nf-ayuda">
                        Registró: {{ i.registeredByName ?? 'la propia persona' }} · {{ i.checkInAt | date: 'HH:mm' : '-0500' }}
                      </span>
                    </span>
                    @if (i.checkOutAt === null) {
                      <button type="button" class="nf-boton-sec" [disabled]="saliendo() === i.id" (click)="salir(i)" [attr.aria-label]="'Registrar salida de ' + i.memberName">
                        Registrar salida
                      </button>
                    } @else {
                      <span class="nf-ayuda">Salió {{ i.checkOutAt | date: 'HH:mm' : '-0500' }}</span>
                    }
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      </div>
    </section>
  `
})
export class RecepcionComponent implements OnInit, OnDestroy {
  private readonly asistencia = inject(AsistenciaService);
  private readonly clientesApi = inject(ClientesService);
  private readonly membresiasApi = inject(MembresiasService);
  private readonly sedesApi = inject(SedesService);

  protected readonly etiquetaEstado = ETIQUETA_ESTADO;
  private readonly hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA });

  protected readonly sedes = signal<Sede[]>([]);
  protected readonly sedesActivas = computed(() => this.sedes().filter((s) => s.active));
  protected readonly sedeId = signal<number | null>(null);

  protected readonly busqueda = signal('');
  protected readonly resultados = signal<ResumenCliente[]>([]);
  protected readonly buscando = signal(false);
  protected readonly errorBusqueda = signal<string | null>(null);
  /** Sin resultados activos: «inactivo» si el dato existe con la afiliación inactiva en este gimnasio. */
  protected readonly motivoVacio = signal<'inexistente' | 'inactivo'>('inexistente');

  protected readonly seleccionado = signal<ResumenCliente | null>(null);
  protected readonly membresia = signal<Membresia | null>(null);
  protected readonly cargandoMembresia = signal(false);
  protected readonly errorMembresia = signal<string | null>(null);

  protected readonly registrando = signal(false);
  protected readonly entrada = signal<Ingreso | null>(null);
  protected readonly errorRegistro = signal<string | null>(null);

  protected readonly abiertas = signal<Ingreso[]>([]);
  protected readonly cargandoAbiertas = signal(true);
  protected readonly errorAbiertas = signal<string | null>(null);
  protected readonly verQuien = signal(false);

  protected readonly hoyIngresos = signal<Ingreso[]>([]);
  protected readonly cargandoHoy = signal(true);
  protected readonly errorHoy = signal<string | null>(null);
  protected readonly saliendo = signal<number | null>(null);
  protected readonly errorSalida = signal<string | null>(null);

  protected readonly recientes = computed(() => this.hoyIngresos().slice(0, RECIENTES));
  protected readonly resumenSedes = computed(() => {
    const cuenta = new Map<string, number>();
    for (const i of this.abiertas()) cuenta.set(i.branchName, (cuenta.get(i.branchName) ?? 0) + 1);
    return Array.from(cuenta, ([sede, n]) => `${sede}: ${n}`).join(' · ');
  });

  private espera: ReturnType<typeof setTimeout> | undefined;
  private enterPendiente = false;

  ngOnInit() {
    this.sedesApi.listar().subscribe({
      next: (s) => {
        this.sedes.set(s);
        const activas = s.filter((x) => x.active);
        if (activas.length > 0) this.sedeId.set(activas[0].id);
      },
      error: (e: HttpErrorResponse) => this.errorBusqueda.set(errorDeApi(e).mensaje)
    });
    this.recargar();
  }

  ngOnDestroy() {
    clearTimeout(this.espera);
  }

  protected iniciales(c: ResumenCliente): string {
    return `${c.firstName.charAt(0)}${c.lastName.charAt(0)}`.toUpperCase();
  }

  protected inicialesNombre(nombre: string): string {
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  /** Solo con membresía vigente se puede registrar la entrada: el servidor responde 409 en los demás casos. */
  protected puedeEntrar(): boolean {
    return this.membresia()?.effectiveStatus === 'current';
  }

  protected conPunto(texto: string | null): string {
    const t = (texto ?? '').trim();
    return /[.!?]$/.test(t) ? t : t + '.';
  }

  /** Enter elige la coincidencia única, o la exacta si hay varias (buscar «C1» no debe confundir con C10…). */
  protected confirmarConEnter(evento: Event) {
    evento.preventDefault();
    if (this.seleccionado()) return;
    if (this.buscando()) {
      this.enterPendiente = true;
      return;
    }
    this.elegirCoincidencia();
  }

  private elegirCoincidencia() {
    const texto = this.busqueda().trim().toLowerCase();
    const lista = this.resultados();
    const exacta = lista.filter((c) => c.documentNumber.toLowerCase() === texto);
    const elegida = lista.length === 1 ? lista[0] : exacta.length === 1 ? exacta[0] : null;
    if (elegida) this.elegir(elegida);
  }

  protected diasRestantes(m: Membresia): number {
    return Math.max(0, Math.round((aMs(m.endDate) - aMs(this.hoy)) / DIA_MS));
  }

  protected buscar(texto: string) {
    this.busqueda.set(texto);
    this.errorBusqueda.set(null);
    clearTimeout(this.espera);
    this.enterPendiente = false;
    if (!texto.trim()) {
      this.resultados.set([]);
      this.buscando.set(false);
      return;
    }
    this.buscando.set(true);
    this.espera = setTimeout(() => {
      this.clientesApi.listar({ q: texto, active: true, size: 5 }).subscribe({
        next: (p) => {
          if (this.busqueda() !== texto) return;
          const t = texto.trim().toLowerCase();
          this.resultados.set(
            [...p.content].sort((a, b) => Number(b.documentNumber.toLowerCase() === t) - Number(a.documentNumber.toLowerCase() === t))
          );
          if (p.content.length > 0) {
            this.buscando.set(false);
            if (this.enterPendiente) {
              this.enterPendiente = false;
              this.elegirCoincidencia();
            }
            return;
          }
          // Nada activo: se consulta sin el filtro para saber si existe con la afiliación inactiva.
          // El API solo ve este gimnasio (RN-20): «existe en otro gimnasio» no se puede saber ni se afirma.
          this.clientesApi.listar({ q: texto, size: 1 }).subscribe({
            next: (todos) => {
              if (this.busqueda() !== texto) return;
              this.motivoVacio.set(todos.content.length > 0 ? 'inactivo' : 'inexistente');
              this.buscando.set(false);
            },
            error: () => {
              this.motivoVacio.set('inexistente');
              this.buscando.set(false);
            }
          });
        },
        error: (e: HttpErrorResponse) => {
          this.errorBusqueda.set(errorDeApi(e).mensaje);
          this.buscando.set(false);
        }
      });
    }, 300);
  }

  protected elegir(c: ResumenCliente) {
    this.seleccionado.set(c);
    this.entrada.set(null);
    this.errorRegistro.set(null);
    this.membresia.set(null);
    this.errorMembresia.set(null);
    this.cargandoMembresia.set(true);
    this.membresiasApi.listar({ memberId: c.memberId }).subscribe({
      next: (l) => {
        // La vigente primero; si no hay, la de fin más reciente (para decir por qué no puede entrar).
        const vigente = l.find((m) => m.effectiveStatus === 'current');
        const reciente = [...l].sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null;
        this.membresia.set(vigente ?? reciente);
        this.cargandoMembresia.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorMembresia.set(errorDeApi(e).mensaje);
        this.cargandoMembresia.set(false);
      }
    });
  }

  protected limpiar() {
    this.seleccionado.set(null);
    this.entrada.set(null);
    this.errorRegistro.set(null);
    this.busqueda.set('');
    this.resultados.set([]);
  }

  protected registrar() {
    const c = this.seleccionado();
    const sede = this.sedeId();
    if (!c) return;
    if (sede === null) {
      this.errorRegistro.set('No hay una sede activa para registrar la entrada.');
      return;
    }
    this.errorRegistro.set(null);
    this.registrando.set(true);
    this.asistencia.ingresar(sede, c.memberId).subscribe({
      next: (i) => {
        this.registrando.set(false);
        this.entrada.set(i);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.registrando.set(false);
        this.errorRegistro.set(errorDeApi(e).mensaje);
      }
    });
  }

  protected salir(i: Ingreso) {
    this.errorSalida.set(null);
    this.saliendo.set(i.id);
    this.asistencia.salir(i.id).subscribe({
      next: () => {
        this.saliendo.set(null);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.saliendo.set(null);
        this.errorSalida.set(errorDeApi(e).mensaje);
      }
    });
  }

  private recargar() {
    this.asistencia.listar({ open: true }).subscribe({
      next: (l) => {
        this.abiertas.set(l);
        this.errorAbiertas.set(null);
        this.cargandoAbiertas.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorAbiertas.set(errorDeApi(e).mensaje);
        this.cargandoAbiertas.set(false);
      }
    });
    this.asistencia.listar({ from: this.hoy, to: this.hoy }).subscribe({
      next: (l) => {
        this.hoyIngresos.set(l);
        this.errorHoy.set(null);
        this.cargandoHoy.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorHoy.set(errorDeApi(e).mensaje);
        this.cargandoHoy.set(false);
      }
    });
  }
}
