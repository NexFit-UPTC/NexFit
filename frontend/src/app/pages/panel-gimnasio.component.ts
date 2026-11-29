import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AsignacionesService, Entrenador } from '../core/asignaciones.service';
import { AsistenciaService, Ingreso } from '../core/asistencia.service';
import { Clase, ClasesService } from '../core/clases.service';
import { Equipo, EquiposService } from '../core/equipos.service';
import { diaCorto, fechaEnZona, fechaLarga, horaEnZona, horaMinutoEnZona, iniciales } from '../core/fechas-gimnasio';
import { Membresia, MembresiasService } from '../core/membresias.service';
import { PanelGimnasio, PanelService } from '../core/panel.service';
import { PersonalService } from '../core/personal.service';
import { PlanesService } from '../core/planes.service';
import { SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';

/** GET /check-ins devuelve como máximo 200 ingresos: con esa cantidad, el gráfico y el conteo son parciales. */
const TOPE_INGRESOS = 200;
const HORA_PRIMERA = 5;
const HORA_ULTIMA = 21;

interface BarraHora {
  hora: number;
  total: number;
  alto: number;
  pico: boolean;
}

/**
 * Panel del gimnasio (mockup 18, US-45). Las tarjetas salen de GET /dashboard/gym; «entradas por hora» y «recientes»
 * se calculan aquí con GET /check-ins del día del gimnasio (la fecha viene de `date`, no del navegador). No muestra
 * `monthRevenue` (acuerdo 8): los ingresos no van en este panel.
 */
@Component({
  selector: 'app-panel-gimnasio',
  imports: [DecimalPipe, RouterLink],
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
    .cifra.acento {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .cifra.acento .nombre,
    .cifra.acento .nota {
      color: var(--sobre-acento);
    }
    .fila {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-4);
      align-items: stretch;
    }
    .fila > section {
      display: grid;
      gap: var(--espacio-3);
      align-content: start;
      min-width: 0;
    }
    .fila > .ancha {
      flex: 2 1 520px;
    }
    .fila > .angosta {
      flex: 1 1 280px;
    }
    h2 {
      margin: 0;
      font-size: 1.25rem;
      letter-spacing: -0.015em;
    }
    .encabezado {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
    }
    .barras {
      display: flex;
      align-items: flex-end;
      gap: 6px;
      height: 230px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .barras li {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      height: 100%;
      min-width: 0;
    }
    .barras .barra {
      display: block;
      width: 100%;
      max-width: 34px;
      min-height: 2px;
      background: color-mix(in srgb, var(--texto) 50%, var(--superficie));
      border-radius: 8px 8px 4px 4px;
    }
    .barras .pico .barra {
      background: var(--acento);
      box-shadow: inset 0 0 0 2px var(--texto);
    }
    .barras .cuenta,
    .barras .hora {
      font-size: 0.6875rem;
      color: var(--texto-suave);
      font-variant-numeric: tabular-nums;
    }
    .barras .cuenta {
      font-weight: 700;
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
      gap: var(--espacio-12);
      min-width: 0;
    }
    .lista .texto {
      display: grid;
      flex: 1;
      min-width: 0;
    }
    .lista .texto strong,
    .lista .texto span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .lista .texto span,
    .lista time {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .lista time {
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .aviso-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12);
      padding: var(--espacio-12) var(--espacio-3);
      background: var(--aviso-fondo);
      border: 1px solid var(--aviso-borde);
      border-radius: var(--radio);
    }
    .aviso-item.info {
      background: var(--info-fondo);
      border-color: var(--info-borde);
    }
    .aviso-item.ok {
      background: var(--exito-fondo);
      border-color: var(--exito-borde);
    }
    .aviso-item strong,
    .aviso-item span {
      display: block;
    }
    .aviso-item span {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .aviso-item a {
      flex: none;
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 var(--espacio-2);
      font-weight: 600;
    }
    .ocupacion {
      font-family: var(--fuente-titulo);
      font-size: 2rem;
      font-weight: 700;
      line-height: 1;
    }
    progress {
      width: 100%;
      height: 8px;
      accent-color: var(--texto);
    }
    .proximas {
      display: grid;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .proximas li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: var(--espacio-12);
      align-items: baseline;
    }
    .proximas .hora {
      font-family: var(--fuente-titulo);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .proximas .cupos {
      font-variant-numeric: tabular-nums;
      color: var(--texto-suave);
    }
    .pasos {
      display: grid;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .pasos li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-12);
    }
    .pasos a {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      font-weight: 600;
    }
    .vacio-seccion {
      margin: 0;
      font-size: 0.875rem;
      color: var(--texto-suave);
    }
  `,
  template: `
    <section class="nf-pagina" aria-labelledby="titulo-panel">
      <header>
        @if (gimnasio()) {
          <p class="fecha">{{ fechaTexto() }}@if (nombreGimnasio()) { · {{ nombreGimnasio() }} }</p>
        }
        <h1 id="titulo-panel">Panel del gimnasio</h1>
      </header>

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }
      @if (fallos().length) {
        <p class="nf-alerta" role="alert">No se pudo cargar: {{ fallos().join(', ') }}. El resto del panel sigue al día.</p>
      }

      @if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando el panel…</p>
      } @else if (gimnasio(); as g) {
        @if (incompleto()) {
          <section class="nf-tarjeta" aria-labelledby="titulo-pasos">
            <h2 id="titulo-pasos">Primeros pasos</h2>
            <p class="nf-ayuda">Tu gimnasio aún no está listo. Completa estos pasos en orden:</p>
            <ol class="pasos">
              @for (p of pasos(); track p.clave) {
                <li>
                  <span class="nf-insignia" [class.exito]="p.hecho">{{ p.hecho ? 'Hecho' : 'Pendiente' }}</span>
                  <a [routerLink]="p.enlace">{{ p.texto }}</a>
                </li>
              }
            </ol>
          </section>
        }

        <div class="tarjetas">
          <div class="cifra oscura">
            <span class="nombre">Entradas hoy</span>
            <span class="valor">{{ g.todayCheckIns | number }}</span>
            <span class="nota">Registradas en todas las sedes</span>
          </div>
          <div class="cifra">
            <span class="nombre">En el gimnasio ahora</span>
            <span class="valor">{{ dentroAhora() }}</span>
            <span class="nota">Entradas sin salida</span>
          </div>
          <div class="cifra">
            <span class="nombre">Clientes activos</span>
            <span class="valor">{{ g.activeClients | number }}</span>
            <span class="nota">{{ g.currentMemberships | number }} con membresía vigente</span>
          </div>
          <div class="cifra acento">
            <span class="nombre">Membresías por vencer</span>
            <span class="valor">{{ g.expiringMemberships | number }}</span>
            <span class="nota">Próximos {{ g.expiringInDays }} {{ g.expiringInDays === 1 ? 'día' : 'días' }}</span>
          </div>
        </div>

        <div class="fila">
          <section class="nf-tarjeta ancha" aria-labelledby="titulo-horas">
            <div class="encabezado">
              <h2 id="titulo-horas">Entradas por hora · hoy</h2>
              @if (pico(); as p) {
                <span class="nf-insignia">Pico {{ p.hora }}:00 · {{ p.total }}</span>
              }
            </div>
            @if (ingresosHoy() === null) {
              <p class="vacio-seccion" role="status">Cargando las entradas…</p>
            } @else if (ingresosHoy()!.length === 0) {
              <p class="nf-vacio">Aún no hay entradas registradas hoy.</p>
            } @else {
              <ol class="barras" aria-label="Entradas por hora, hoy">
                @for (b of barras(); track b.hora) {
                  <li [class.pico]="b.pico">
                    <span class="solo-lectores">{{ b.hora }} horas: {{ b.total }} entradas</span>
                    <span class="cuenta" aria-hidden="true">{{ b.total }}</span>
                    <span class="barra" aria-hidden="true" [style.height.%]="b.alto"></span>
                    <span class="hora" aria-hidden="true">{{ b.hora }}h</span>
                  </li>
                }
              </ol>
              @if (ingresosParciales()) {
                <p class="nf-ayuda" role="note">
                  El gráfico es parcial: el API entrega las últimas {{ tope }} entradas del día. La cifra «Entradas hoy» sí es
                  la del día completo.
                </p>
              }
            }
          </section>

          <section class="nf-tarjeta angosta" aria-labelledby="titulo-recientes">
            <h2 id="titulo-recientes">Entradas recientes</h2>
            @if (ingresosHoy() === null) {
              <p class="vacio-seccion" role="status">Cargando…</p>
            } @else if (recientes().length === 0) {
              <p class="nf-vacio">Sin entradas por ahora.</p>
            } @else {
              <ul class="lista">
                @for (i of recientes(); track i.id) {
                  <li>
                    <span class="nf-avatar" aria-hidden="true">{{ iniciales(i.memberName) }}</span>
                    <span class="texto">
                      <strong>{{ i.memberName }}</strong>
                      <span>{{ i.branchName }}</span>
                    </span>
                    <time [attr.datetime]="i.checkInAt">{{ hora(i.checkInAt) }}</time>
                  </li>
                }
              </ul>
            }
          </section>
        </div>

        <div class="fila">
          <section class="nf-tarjeta angosta" aria-labelledby="titulo-revisar">
            <h2 id="titulo-revisar">Para revisar</h2>
            @if (equiposFuera() === null || sinCupos() === null) {
              <p class="vacio-seccion" role="status">Cargando…</p>
            } @else if (equiposFuera()!.length === 0 && sinCupos()!.length === 0) {
              <p class="aviso-item ok"><strong>Todo en orden: no hay equipos fuera de servicio ni clases llenas.</strong></p>
            } @else {
              @if (equiposFuera()!.length > 0) {
                <div class="aviso-item">
                  <div>
                    <strong>
                      {{ equiposFuera()!.length }}
                      {{ equiposFuera()!.length === 1 ? 'equipo fuera de servicio' : 'equipos fuera de servicio' }}
                    </strong>
                    <span>{{ nombresEquipos() }}</span>
                  </div>
                  <a routerLink="/equipos" aria-label="Ver los equipos fuera de servicio">Ver</a>
                </div>
              }
              @for (c of sinCupos()!; track c.id) {
                <div class="aviso-item info">
                  <div>
                    <strong>{{ c.name }} {{ diaYHora(c) }} sin cupos</strong>
                    <span>{{ c.confirmedBookings }} de {{ c.capacity }} reservas</span>
                  </div>
                  <a routerLink="/clases" [attr.aria-label]="'Ver la clase ' + c.name + ', sin cupos'">Ver</a>
                </div>
              }
            }
          </section>

          <section class="nf-tarjeta angosta" aria-labelledby="titulo-ocupacion">
            <h2 id="titulo-ocupacion">Ocupación de las próximas clases</h2>
            <p class="ocupacion">{{ g.upcomingOccupancy.percent | number: '1.0-0' }} %</p>
            <progress [value]="g.upcomingOccupancy.percent" max="100" aria-label="Ocupación de los próximos 7 días"></progress>
            <p class="nf-ayuda">
              {{ g.upcomingOccupancy.confirmedBookings | number }} de {{ g.upcomingOccupancy.capacity | number }} cupos en
              {{ g.upcomingOccupancy.classes | number }} clases de los próximos 7 días.
            </p>
            @if (proximas() === null) {
              <p class="vacio-seccion" role="status">Cargando las clases…</p>
            } @else if (proximas()!.length === 0) {
              <p class="vacio-seccion">No hay clases programadas en los próximos 7 días.</p>
            } @else {
              <ul class="proximas">
                @for (c of proximas()!; track c.id) {
                  <li>
                    <span class="hora">{{ diaYHora(c) }}</span>
                    <span>{{ c.name }}</span>
                    <span class="cupos">{{ c.confirmedBookings }}/{{ c.capacity }}</span>
                  </li>
                }
              </ul>
            }
          </section>

          <section class="nf-tarjeta angosta" aria-labelledby="titulo-vencer">
            <h2 id="titulo-vencer">Membresías por vencer</h2>
            <p class="nf-ayuda">Informativo: la renovación se hace en recepción.</p>
            @if (porVencer() === null) {
              <p class="vacio-seccion" role="status">Cargando…</p>
            } @else if (porVencer()!.length === 0) {
              <p class="vacio-seccion">Ninguna membresía vence en los próximos {{ g.expiringInDays }} {{ g.expiringInDays === 1 ? 'día' : 'días' }}.</p>
            } @else {
              <ul class="lista">
                @for (m of porVencer()!; track m.id) {
                  <li>
                    <span class="nf-avatar" aria-hidden="true">{{ iniciales(m.memberName) }}</span>
                    <span class="texto">
                      <strong>{{ m.memberName }}</strong>
                      <span>{{ m.planName }}</span>
                    </span>
                    <time [attr.datetime]="m.endDate">Vence {{ dia(m.endDate) }}</time>
                  </li>
                }
              </ul>
              @if (porVencer()!.length < g.expiringMemberships) {
                <p class="nf-ayuda">Se muestran {{ porVencer()!.length }} de {{ g.expiringMemberships | number }}.</p>
              }
            }
          </section>

          <section class="nf-tarjeta angosta" aria-labelledby="titulo-entrenadores">
            <h2 id="titulo-entrenadores">Entrenadores</h2>
            @if (entrenadores() === null) {
              <p class="vacio-seccion" role="status">Cargando…</p>
            } @else if (entrenadores()!.length === 0) {
              <p class="vacio-seccion">Aún no hay entrenadores activos en el gimnasio.</p>
            } @else {
              <ul class="lista">
                @for (e of entrenadores()!; track e.memberId) {
                  <li>
                    <span class="nf-avatar" aria-hidden="true">{{ iniciales(e.name) }}</span>
                    <span class="texto">
                      <strong>{{ e.name }}</strong>
                      <span>{{ e.specialty || 'Sin especialidad' }}</span>
                    </span>
                    <span class="nf-ayuda">{{ e.activeStudents }} {{ e.activeStudents === 1 ? 'cliente' : 'clientes' }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      }
    </section>
  `
})
export class PanelGimnasioComponent implements OnInit {
  private readonly panel = inject(PanelService);
  private readonly asistencia = inject(AsistenciaService);
  private readonly equiposApi = inject(EquiposService);
  private readonly clasesApi = inject(ClasesService);
  private readonly membresiasApi = inject(MembresiasService);
  private readonly asignaciones = inject(AsignacionesService);
  private readonly sesion = inject(SessionService);
  private readonly sedesApi = inject(SedesService);
  private readonly planesApi = inject(PlanesService);
  private readonly personalApi = inject(PersonalService);

  // «Primeros pasos» (G15): null mientras no llega el dato; si un GET falla se queda en null y la tarjeta no aparece.
  private readonly totalSedes = signal<number | null>(null);
  private readonly totalPlanes = signal<number | null>(null);
  private readonly totalPersonal = signal<number | null>(null);
  /** Falta sede o plan, o no hay más personal que el propio Administrador. Las clases no cuentan para mostrarla. */
  protected readonly incompleto = computed(() => {
    const [sedes, planes, personal] = [this.totalSedes(), this.totalPlanes(), this.totalPersonal()];
    if (sedes === null || planes === null || personal === null) return false;
    return sedes === 0 || planes === 0 || personal <= 1;
  });
  protected readonly pasos = computed(() => [
    { clave: 'sede', texto: 'Crea tu primera sede', enlace: '/planes', hecho: (this.totalSedes() ?? 0) > 0 },
    { clave: 'plan', texto: 'Crea un plan de membresía', enlace: '/planes', hecho: (this.totalPlanes() ?? 0) > 0 },
    { clave: 'personal', texto: 'Agrega a tu personal (Recepción y Entrenadores)', enlace: '/personal', hecho: (this.totalPersonal() ?? 0) > 1 },
    {
      clave: 'clientes',
      texto: 'Afilia a tus clientes: lo hace Recepción, crea una cuenta de Recepción en Personal',
      enlace: '/personal',
      hecho: (this.gimnasio()?.activeClients ?? 0) > 0
    },
    { clave: 'clases', texto: 'Programa tus clases de los próximos 7 días', enlace: '/clases', hecho: (this.clasesSemana()?.length ?? 0) > 0 }
  ]);

  protected readonly tope = TOPE_INGRESOS;
  protected readonly iniciales = iniciales;

  protected readonly gimnasio = signal<PanelGimnasio | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly fallos = signal<string[]>([]);

  protected readonly ingresosHoy = signal<Ingreso[] | null>(null);
  protected readonly abiertos = signal<Ingreso[] | null>(null);
  protected readonly equiposFuera = signal<Equipo[] | null>(null);
  protected readonly clasesSemana = signal<Clase[] | null>(null);
  protected readonly porVencer = signal<Membresia[] | null>(null);
  protected readonly entrenadores = signal<Entrenador[] | null>(null);

  protected readonly nombreGimnasio = computed(() => this.sesion.establecimiento()?.name ?? '');
  protected readonly fechaTexto = computed(() => {
    const g = this.gimnasio();
    return g ? fechaLarga(g.date) : '';
  });
  private readonly zona = computed(() => this.gimnasio()?.timezone ?? 'America/Bogota');

  protected readonly ingresosParciales = computed(() => (this.ingresosHoy()?.length ?? 0) >= TOPE_INGRESOS);
  protected readonly dentroAhora = computed(() => {
    const abiertos = this.abiertos();
    if (abiertos === null) return '…';
    return abiertos.length >= TOPE_INGRESOS ? `${TOPE_INGRESOS}+` : String(abiertos.length);
  });

  protected readonly barras = computed<BarraHora[]>(() => {
    const ingresos = this.ingresosHoy() ?? [];
    const zona = this.zona();
    const porHora = new Map<number, number>();
    for (const i of ingresos) {
      const h = horaEnZona(i.checkInAt, zona);
      porHora.set(h, (porHora.get(h) ?? 0) + 1);
    }
    const horas = [...porHora.keys()];
    const desde = Math.min(HORA_PRIMERA, ...horas);
    const hasta = Math.max(HORA_ULTIMA, ...horas);
    const maximo = Math.max(1, ...porHora.values());
    const mayor = Math.max(0, ...porHora.values());
    const filas: BarraHora[] = [];
    for (let h = desde; h <= hasta; h++) {
      const total = porHora.get(h) ?? 0;
      filas.push({ hora: h, total, alto: Math.round((total / maximo) * 70), pico: total > 0 && total === mayor });
    }
    return filas;
  });
  protected readonly pico = computed(() => {
    const barras = this.barras().filter((b) => b.pico);
    return barras.length ? barras[0] : null;
  });

  /** Más recientes primero: el API ya las entrega en ese orden. */
  protected readonly recientes = computed(() => (this.ingresosHoy() ?? []).slice(0, 5));

  protected readonly sinCupos = computed(() => {
    const clases = this.clasesSemana();
    return clases === null ? null : clases.filter((c) => c.status === 'scheduled' && c.freeSlots === 0).slice(0, 3);
  });
  protected readonly proximas = computed(() => {
    const clases = this.clasesSemana();
    return clases === null ? null : clases.filter((c) => c.status === 'scheduled').slice(0, 3);
  });
  protected readonly nombresEquipos = computed(() => {
    const nombres = (this.equiposFuera() ?? []).map((e) => e.name);
    if (nombres.length <= 2) return nombres.join(' y ');
    return `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`;
  });

  ngOnInit(): void {
    this.panel.gimnasio().subscribe({
      next: (g) => {
        this.gimnasio.set(g);
        this.cargando.set(false);
        this.cargarDetalle(g);
      },
      error: () => {
        this.error.set('No se pudieron cargar los indicadores.');
        this.cargando.set(false);
      }
    });
  }

  private cargarDetalle(g: PanelGimnasio): void {
    // «Hoy» es la fecha del gimnasio (`date` del panel), no la del navegador (RN-27).
    const hoy = g.date;
    const ahora = new Date();
    const en7Dias = new Date(ahora.getTime() + 7 * 86_400_000);
    this.leer(this.asistencia.listar({ from: hoy, to: hoy }), this.ingresosHoy, 'entradas por hora');
    this.leer(this.asistencia.listar({ open: true }), this.abiertos, 'personas en el gimnasio');
    this.leer(this.equiposApi.listar({ status: 'out_of_service' }), this.equiposFuera, 'equipos fuera de servicio');
    this.leer(
      this.clasesApi.listar({ from: ahora.toISOString(), to: en7Dias.toISOString(), status: 'scheduled', size: 50 }),
      this.clasesSemana,
      'clases'
    );
    this.leer(this.membresiasApi.listar({ expiringInDays: g.expiringInDays }), this.porVencer, 'membresías por vencer');
    this.leer(this.asignaciones.entrenadores(), this.entrenadores, 'entrenadores');
    this.sedesApi.listar().subscribe({ next: (s) => this.totalSedes.set(s.filter((x) => x.active).length), error: () => undefined });
    this.planesApi.listar().subscribe({ next: (p) => this.totalPlanes.set(p.filter((x) => x.active).length), error: () => undefined });
    this.personalApi.listar(0, 1).subscribe({ next: (p) => this.totalPersonal.set(p.totalElements), error: () => undefined });
  }

  private leer<T, R>(fuente: Observable<R>, destino: WritableSignal<T | null>, nombre: string): void {
    fuente.subscribe({
      next: (r) => {
        const lista = (Array.isArray(r) ? r : ((r as { content?: unknown }).content ?? [])) as unknown as T;
        destino.set(lista);
      },
      error: () => {
        destino.set([] as unknown as T);
        this.fallos.update((f) => [...f, nombre]);
      }
    });
  }

  protected hora(iso: string): string {
    return horaMinutoEnZona(iso, this.zona());
  }

  protected dia(fecha: string): string {
    return diaCorto(fecha);
  }

  /** «18:00» si la clase es de hoy; «mar 25 · 18:00» si es otro día. */
  protected diaYHora(c: Clase): string {
    const hora = horaMinutoEnZona(c.startsAt, this.zona());
    const fecha = fechaEnZona(c.startsAt, this.zona());
    return fecha === this.gimnasio()?.date ? hora : `${diaCorto(fecha)} · ${hora}`;
  }
}
