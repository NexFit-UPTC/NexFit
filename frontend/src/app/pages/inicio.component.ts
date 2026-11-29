import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AsistenciaService, Ingreso } from '../core/asistencia.service';
import { ContarDirective } from '../core/contar.directive';
import { EntrenamientosService, Progreso, RegistroPeso, ResumenEntrenamiento } from '../core/entrenamientos.service';
import { FOTO_INICIO } from '../core/imagenes';
import { ETIQUETA_ESTADO, Membresia, MembresiasService } from '../core/membresias.service';
import { Reserva, ReservasService } from '../core/reservas.service';
import { RevelarDirective } from '../core/revelar.directive';
import { ETIQUETA_CATEGORIA, ETIQUETA_NIVEL, ResumenRutina, RutinasService } from '../core/rutinas.service';
import { Sede, SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';

interface DiaCalendario {
  numero: number;
  asistio: boolean;
  futuro: boolean;
  etiqueta: string;
}

interface DiaSemana {
  letra: string;
  hecho: boolean;
  etiqueta: string;
}

/** Qué le toca hacer al Cliente hoy; de esto sale la única acción principal de la tarjeta «Hoy». */
type EstadoHoy = 'cargando' | 'sin-membresia' | 'sin-entrada' | 'dentro' | 'entreno';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const LETRAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const ZONA = 'America/Bogota';
/** Con esta cantidad de días o menos, la membresía vigente se marca «Por vencer». */
export const DIAS_POR_VENCER = 7;

function aMs(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Fecha AAAA-MM-DD en la zona del gimnasio. */
function diaDe(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA });
}

/**
 * Inicio del Cliente (mockup 07): arriba la tarjeta «Hoy» con una sola acción principal; debajo, racha, meta
 * semanal por días, peso, membresía, próximas clases y asistencia del mes. Solo reúne datos que ya entrega la API;
 * si una consulta secundaria falla, esa tarjeta se omite y el resto sigue funcionando.
 */
@Component({
  selector: 'app-inicio',
  imports: [DecimalPipe, FormsModule, RouterLink, ContarDirective, RevelarDirective],
  styles: `
    .inicio-rejilla {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .inicio-columna {
      display: grid;
      gap: var(--espacio-3);
      min-width: 0;
    }
    .hoy {
      display: grid;
      gap: var(--espacio-3);
    }
    .hoy h2,
    .hoy p {
      margin: 0;
    }
    .hoy-acciones {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2);
    }
    .hoy-acciones a,
    .hoy-acciones button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 48px;
      text-decoration: none;
    }
    .hoy-campos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-3);
    }
    .hoy-campos label {
      display: grid;
      gap: var(--espacio-1);
      min-width: min(100%, 220px);
      font-size: 0.875rem;
      font-weight: 600;
    }
    .hoy select {
      min-height: 44px;
    }
    .foto-inicio {
      margin: 0 0 var(--espacio-3);
      overflow: hidden;
      border-radius: var(--radio-grande);
    }
    .foto-inicio img {
      display: block;
      width: 100%;
      aspect-ratio: 21 / 9;
      object-fit: cover;
    }
    .semana {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: var(--espacio-1);
      margin: 0;
      padding: 0;
      list-style: none;
      text-align: center;
    }
    .semana li {
      display: grid;
      gap: var(--espacio-1);
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .semana .punto {
      height: 28px;
      border: 1px solid var(--borde);
      border-radius: 8px;
    }
    .semana li.hecho .punto {
      background: var(--acento);
      border-color: var(--acento);
    }
    /* Los días que faltan se atenúan solo en el cuadro: el número conserva el contraste (≥ 4,5:1) y no se lee como «inactivo». */
    .nf-calendario li.futuro {
      opacity: 1;
    }
    .nf-calendario li.futuro .nf-dia {
      opacity: 0.45;
    }
    .dias-restantes {
      font-family: var(--fuente-titulo);
      font-size: 1.9rem;
      font-weight: 700;
      line-height: 1.1;
    }
    .nf-proximas strong,
    .nf-proximas .nf-ayuda {
      display: block;
    }
    @media (max-width: 1100px) {
      .inicio-rejilla {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <div>
          <p class="nf-fecha">{{ fechaLarga() }}</p>
          <h1>Hola, {{ nombre() }}</h1>
        </div>
      </div>

      @if (error()) {
        <p class="nf-alerta" role="alert">
          No pudimos cargar tu información.
          <button type="button" class="nf-boton-texto" (click)="cargar()">Reintentar</button>
        </p>
      } @else if (cargando()) {
        <div class="nf-esqueleto" aria-hidden="true">
          <div class="nf-esqueleto-bloque nf-esqueleto-imagen"></div>
          <div class="nf-esqueleto-bloque nf-esqueleto-linea media"></div>
          <div class="nf-esqueleto-bloque nf-esqueleto-linea corta"></div>
        </div>
        <p class="solo-lectores" role="status">Cargando tu información…</p>
      }

      @if (fotoInicioVisible()) {
        <figure class="foto-inicio">
          <img [src]="fotoInicio" alt="Persona agarrando una barra con discos en el gimnasio" (error)="fotoInicioVisible.set(false)" />
        </figure>
      }

      <section class="nf-tarjeta hoy" aria-labelledby="t-hoy" data-testid="hoy" appRevelar>
        <p class="nf-eyebrow">Hoy</p>
        @switch (estadoHoy()) {
          @case ('cargando') {
            <h2 id="t-hoy">Preparando tu día…</h2>
          }
          @case ('sin-membresia') {
            <h2 id="t-hoy">{{ titulosinMembresia() }}</h2>
            <p class="nf-ayuda">{{ detalleSinMembresia() }}</p>
          }
          @case ('sin-entrada') {
            <h2 id="t-hoy">Registra tu entrada</h2>
            <p class="nf-ayuda">Cuando llegues al gimnasio, registra tu entrada: suma a tu asistencia del mes.</p>
            @if (sedes().length > 1) {
              <div class="hoy-campos">
                <label>
                  Sede
                  <select class="nf-entrada" name="sede" [(ngModel)]="sedeId">
                    @for (s of sedes(); track s.id) {
                      <option [ngValue]="s.id">{{ s.name }}</option>
                    }
                  </select>
                </label>
              </div>
            }
            <div class="hoy-acciones">
              <button type="button" class="nf-boton" [disabled]="enviando() || sedeId === null" (click)="registrarEntrada()">
                Registrar mi entrada
              </button>
            </div>
          }
          @case ('dentro') {
            <h2 id="t-hoy">Estás en {{ abierta()?.branchName }}</h2>
            <p class="nf-ayuda">
              <span class="nf-insignia exito">Dentro</span>
              Entraste a las {{ hora(abierta()!.checkInAt) }}.
              @if (rutinaElegida()) {
                Empieza tu rutina cuando quieras.
              } @else {
                Aún no tienes una rutina activa: tu entrenador te la asignará.
              }
            </p>
            @if (rutinas().length > 1) {
              <div class="hoy-campos">
                <label>
                  Rutina de hoy
                  <select class="nf-entrada" name="rutina" [ngModel]="rutinaElegida()?.id" (ngModelChange)="rutinaId.set($event)">
                    @for (r of rutinas(); track r.id) {
                      <option [ngValue]="r.id">{{ r.name }}</option>
                    }
                  </select>
                </label>
              </div>
            }
            @if (rutinaElegida(); as r) {
              <p class="nf-chips">
                @if (r.estimatedMinutes) {
                  <span class="nf-chip">≈ {{ r.estimatedMinutes }} min</span>
                }
                @if (r.estimatedKcal) {
                  <span class="nf-chip">≈ {{ r.estimatedKcal }} kcal</span>
                }
                <span class="nf-chip">{{ r.exerciseCount }} {{ r.exerciseCount === 1 ? 'ejercicio' : 'ejercicios' }}</span>
                @if (categoriaNivel(r); as cn) {
                  <span class="nf-chip">{{ cn }}</span>
                }
              </p>
              <p class="nf-ayuda">De {{ r.trainerName }}, tu entrenador</p>
            }
            <div class="hoy-acciones">
              @if (rutinaElegida(); as r) {
                <a class="nf-boton" [routerLink]="['/rutinas', r.id, 'entrenar']">Empezar {{ r.name }}</a>
              }
              <button type="button" [class]="rutinaElegida() ? 'nf-boton-sec' : 'nf-boton'" [disabled]="enviando()" (click)="registrarSalida(abierta()!)">
                Registrar salida
              </button>
            </div>
          }
          @case ('entreno') {
            <h2 id="t-hoy">Entrenaste hoy: {{ ejerciciosHoy() }} {{ ejerciciosHoy() === 1 ? 'ejercicio' : 'ejercicios' }}</h2>
            <p class="nf-ayuda">Ya cuenta para tu racha y para tu meta semanal.</p>
            <div class="hoy-acciones">
              <a class="nf-boton" routerLink="/progreso">Ver mi progreso</a>
              @if (abierta(); as i) {
                <button type="button" class="nf-boton-sec" [disabled]="enviando()" (click)="registrarSalida(i)">Registrar salida</button>
              }
            </div>
          }
        }
        @if (errorEntrada(); as e) {
          <p class="nf-error-campo" role="alert">{{ e }}</p>
        }
      </section>

      <div class="inicio-rejilla">
        <div class="inicio-columna">
          <section class="nf-tarjeta" aria-labelledby="t-rutinas" appRevelar>
            <div class="nf-cabecera">
              <h2 id="t-rutinas">{{ rutinas().length === 1 ? 'Tu rutina activa' : 'Tus rutinas activas' }}</h2>
              <a routerLink="/rutinas">Ver rutinas</a>
            </div>
            @if (rutinas().length === 0) {
              <p class="nf-ayuda">
                {{ cargando() ? 'Cargando rutinas…' : 'Aún no tienes una rutina activa. Cuando tu entrenador te asigne una, aparecerá aquí.' }}
              </p>
            } @else {
              <ul class="nf-proximas">
                @for (r of rutinas(); track r.id) {
                  <li>
                    <span>
                      <strong>{{ r.name }}</strong>
                      <span class="nf-ayuda">
                        {{ r.exerciseCount }} {{ r.exerciseCount === 1 ? 'ejercicio' : 'ejercicios' }}
                        @if (r.estimatedMinutes) {
                          · ≈ {{ r.estimatedMinutes }} min
                        }
                        @if (r.estimatedKcal) {
                          · ≈ {{ r.estimatedKcal }} kcal
                        }
                      </span>
                    </span>
                  </li>
                }
              </ul>
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="t-clases" appRevelar>
            <div class="nf-cabecera">
              <h2 id="t-clases">Mis próximas clases</h2>
              <a routerLink="/clases-reservas">Reservar una clase</a>
            </div>
            @if (proximas().length === 0) {
              <p class="nf-ayuda">No tienes clases reservadas. Reserva un cupo en Clases y reservas.</p>
            } @else {
              <ul class="nf-proximas">
                @for (c of proximas(); track c.id) {
                  <li>
                    <span class="nf-hora">
                      <small>{{ diaCorto(c.classStartsAt) }}</small>
                      {{ hora(c.classStartsAt) }}
                    </span>
                    <span>
                      <strong>{{ c.className }}</strong>
                      <span class="nf-ayuda">{{ c.branchName }}</span>
                    </span>
                    <span class="nf-insignia exito">Reservada</span>
                  </li>
                }
              </ul>
            }
          </section>

          @if (calendario().length > 0) {
            <section class="nf-tarjeta" aria-labelledby="t-mes" appRevelar>
              <div class="nf-cabecera">
                <h2 id="t-mes">Asistencia de {{ mes() }}</h2>
                <span class="nf-ayuda">
                  {{ diasAsistidos() }} {{ diasAsistidos() === 1 ? 'día' : 'días' }} con entrada registrada
                </span>
              </div>
              <p class="nf-ayuda">Cada día marcado es un día en que registraste tu entrada. No es lo mismo que la racha.</p>
              <ol class="nf-calendario">
                @for (d of calendario(); track d.numero) {
                  <li [class.hecho]="d.asistio" [class.futuro]="d.futuro" [attr.aria-label]="d.etiqueta">
                    <span class="nf-dia" aria-hidden="true"></span>
                    <small aria-hidden="true">{{ d.numero }}</small>
                  </li>
                }
              </ol>
            </section>
          }
        </div>

        <div class="inicio-columna">
          @if (progreso(); as p) {
            <section class="nf-tarjeta" aria-labelledby="t-racha" appRevelar>
              <h2 id="t-racha">Racha</h2>
              <p class="nf-indicador-valor"><span [appContar]="p.streak"></span> {{ p.streak === 1 ? 'día' : 'días' }}</p>
              <p class="nf-ayuda">Días seguidos en los que guardaste un entrenamiento. Ir al gimnasio sin entrenar en la app no la suma.</p>
            </section>

            <section class="nf-tarjeta" aria-labelledby="t-meta" appRevelar>
              <h2 id="t-meta">Meta semanal</h2>
              @if (p.weeklyGoal; as meta) {
                <p class="nf-indicador-valor"><span [appContar]="p.weekCount"></span><small> / {{ meta }} entrenamientos</small></p>
              } @else {
                <p class="nf-indicador-valor"><span [appContar]="p.weekCount"></span><small> esta semana</small></p>
              }
              <ol class="semana" aria-label="Días de esta semana">
                @for (d of semana(); track $index) {
                  <li [class.hecho]="d.hecho" [attr.aria-label]="d.etiqueta">
                    <span class="punto" aria-hidden="true"></span>
                    <span aria-hidden="true">{{ d.letra }}</span>
                  </li>
                }
              </ol>
              @if (p.weeklyGoal; as meta) {
                <p class="nf-ayuda">
                  {{ p.weekCount >= meta ? 'Meta cumplida esta semana' : 'Te falta ' + (meta - p.weekCount) + ' esta semana' }}
                </p>
              } @else {
                <a routerLink="/progreso">Definir una meta</a>
              }
            </section>
          }

          <section class="nf-tarjeta" aria-labelledby="t-peso" appRevelar>
            <h2 id="t-peso">Peso</h2>
            @if (pesoActual(); as kg) {
              <p class="nf-indicador-valor"><span [appContar]="kg" [appContarDecimales]="1"></span><small> kg</small></p>
              @if (cambioPeso(); as c) {
                <p class="nf-ayuda">{{ c > 0 ? '+' : '' }}{{ c | number: '1.1-1' }} kg desde el primer registro</p>
              }
            } @else {
              <p class="nf-ayuda">Aún no registras tu peso.</p>
              <a routerLink="/progreso">Registrar mi peso</a>
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="t-plan" appRevelar>
            <h2 id="t-plan">Mi membresía</h2>
            @if (membresiaMostrada(); as m) {
              <p>
                <strong>{{ m.planName }}</strong>
                <span [class]="'nf-insignia ' + claseInsignia()" data-testid="insignia-membresia">{{ etiquetaMembresia() }}</span>
              </p>
              @if (m.effectiveStatus === 'current') {
                <p class="dias-restantes"><span [appContar]="diasRestantes()"></span><small> {{ diasRestantes() === 1 ? 'día' : 'días' }}</small></p>
                <p class="nf-ayuda">
                  @if (porVencer()) {
                    Está por vencer: vence el {{ fechaLargaCorta(m.endDate) }}. Renueva en recepción.
                  } @else {
                    Vence el {{ fechaLargaCorta(m.endDate) }} · renueva en recepción
                  }
                </p>
              } @else {
                <p class="nf-ayuda">{{ detalleSinMembresia() }}</p>
              }
            } @else if (membresiasEstado() === 'ok') {
              <p class="nf-ayuda">Aún no tienes membresía. Consulta los planes en recepción.</p>
            }
          </section>
        </div>
      </div>
    </section>
  `
})
export class InicioComponent implements OnInit {
  private readonly entrenamientos = inject(EntrenamientosService);
  private readonly rutinasApi = inject(RutinasService);
  private readonly reservas = inject(ReservasService);
  private readonly membresias = inject(MembresiasService);
  private readonly asistencia = inject(AsistenciaService);
  private readonly sedesApi = inject(SedesService);
  private readonly sesion = inject(SessionService);

  protected readonly progreso = signal<Progreso | null>(null);
  protected readonly pesos = signal<RegistroPeso[]>([]);
  protected readonly historial = signal<ResumenEntrenamiento[]>([]);
  protected readonly historialListo = signal(false);
  /** Rutinas activas, la más reciente primero. */
  protected readonly rutinas = signal<ResumenRutina[]>([]);
  protected readonly rutinaId = signal<number | null>(null);
  protected readonly reservasConfirmadas = signal<Reserva[]>([]);
  protected readonly membresiasLista = signal<Membresia[]>([]);
  protected readonly membresiasEstado = signal<'cargando' | 'ok' | 'error'>('cargando');
  protected readonly ingresos = signal<Ingreso[]>([]);
  protected readonly ingresosListos = signal(false);
  protected readonly sedes = signal<Sede[]>([]);
  protected sedeId: number | null = null;

  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorEntrada = signal<string | null>(null);

  protected readonly nombre = computed(() => this.sesion.usuario()?.firstName ?? '');
  protected readonly fotoInicio = FOTO_INICIO;
  protected readonly fotoInicioVisible = signal(true);
  /** «Hoy» según el gimnasio (lo informa la API); si aún no llegó, la fecha del navegador. */
  private readonly hoy = computed(() => this.progreso()?.today ?? new Date().toLocaleDateString('en-CA', { timeZone: ZONA }));

  protected readonly fechaLarga = computed(() => {
    const [a, m, d] = this.hoy().split('-').map(Number);
    const dia = new Date(a, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long' });
    return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${d} de ${MESES[m - 1]}`;
  });
  protected readonly mes = computed(() => MESES[Number(this.hoy().split('-')[1]) - 1]);

  protected readonly pesoActual = computed(() => {
    const lista = this.pesos();
    return lista.length > 0 ? lista[lista.length - 1].weightKg : null;
  });
  protected readonly cambioPeso = computed(() => {
    const lista = this.pesos();
    if (lista.length < 2) return null;
    return Math.round((lista[lista.length - 1].weightKg - lista[0].weightKg) * 10) / 10;
  });

  protected readonly proximas = computed(() => {
    const ahora = Date.now();
    return this.reservasConfirmadas()
      .filter((r) => new Date(r.classStartsAt).getTime() >= ahora)
      .sort((a, b) => a.classStartsAt.localeCompare(b.classStartsAt))
      .slice(0, 3);
  });

  protected readonly abierta = computed(() => this.ingresos().find((i) => i.checkOutAt === null && diaDe(i.checkInAt) === this.hoy()) ?? null);

  /** La rutina elegida en el selector; por defecto la más reciente. */
  protected readonly rutinaElegida = computed(() => {
    const lista = this.rutinas();
    return lista.find((r) => r.id === this.rutinaId()) ?? lista[0] ?? null;
  });

  /** Ejercicios que completó hoy (suma de sus entrenamientos de hoy); 0 si no entrenó. */
  protected readonly ejerciciosHoy = computed(() =>
    this.historial()
      .filter((h) => h.performedOn === this.hoy())
      .reduce((total, h) => total + h.completedCount, 0)
  );
  private readonly entrenoHoy = computed(() => this.historial().some((h) => h.performedOn === this.hoy()));

  /** La membresía que importa: la vigente (la que vence más tarde); si no, la programada; si no, la más reciente. */
  protected readonly membresiaMostrada = computed<Membresia | null>(() => {
    const lista = this.membresiasLista();
    const porFin = (a: Membresia, b: Membresia) => b.endDate.localeCompare(a.endDate);
    return (
      lista.filter((m) => m.effectiveStatus === 'current').sort(porFin)[0] ??
      lista.filter((m) => m.effectiveStatus === 'scheduled').sort((a, b) => a.startDate.localeCompare(b.startDate))[0] ??
      [...lista].sort(porFin)[0] ??
      null
    );
  });
  private readonly vigente = computed(() => this.membresiaMostrada()?.effectiveStatus === 'current');

  protected readonly diasRestantes = computed(() => {
    const m = this.membresiaMostrada();
    return m ? Math.max(0, Math.round((aMs(m.endDate) - aMs(this.hoy())) / 86_400_000)) : 0;
  });
  protected readonly porVencer = computed(() => this.vigente() && this.diasRestantes() <= DIAS_POR_VENCER);
  protected readonly etiquetaMembresia = computed(() => {
    const m = this.membresiaMostrada();
    if (!m) return '';
    return this.porVencer() ? 'Por vencer' : m.effectiveStatus === 'current' ? 'Activa' : ETIQUETA_ESTADO[m.effectiveStatus];
  });
  protected readonly claseInsignia = computed(() => {
    const m = this.membresiaMostrada();
    if (!m) return '';
    if (this.porVencer()) return 'aviso';
    return m.effectiveStatus === 'current' ? 'exito' : 'alerta';
  });

  /**
   * Si falla /memberships no se bloquea la entrada (el servidor la valida igual); mientras carga, «cargando».
   * Quien ya está dentro o ya entrenó hoy conserva su tarjeta aunque la membresía haya cambiado.
   */
  protected readonly estadoHoy = computed<EstadoHoy>(() => {
    if (!this.progreso() || !this.historialListo() || !this.ingresosListos() || this.membresiasEstado() === 'cargando') {
      return 'cargando';
    }
    if (this.entrenoHoy()) return 'entreno';
    if (this.abierta()) return 'dentro';
    if (this.membresiasEstado() === 'ok' && !this.vigente()) return 'sin-membresia';
    return 'sin-entrada';
  });

  protected readonly titulosinMembresia = computed(() => {
    const m = this.membresiaMostrada();
    switch (m?.effectiveStatus) {
      case 'expired':
        return `Tu membresía venció el ${this.fechaLargaCorta(m.endDate)}`;
      case 'suspended':
        return 'Tu membresía está suspendida';
      case 'cancelled':
        return 'Tu membresía fue cancelada';
      case 'scheduled':
        return `Tu membresía empieza el ${this.fechaLargaCorta(m.startDate)}`;
      default:
        return 'Aún no tienes membresía';
    }
  });
  protected readonly detalleSinMembresia = computed(() => {
    switch (this.membresiaMostrada()?.effectiveStatus) {
      case 'expired':
        return 'Renueva en recepción para volver a registrar tu entrada y entrenar.';
      case 'suspended':
      case 'cancelled':
        return 'Pregunta en recepción qué pasó y cómo reactivarla.';
      case 'scheduled':
        return 'Podrás registrar tu entrada desde ese día.';
      default:
        return 'Ve a recepción con tu documento para que te afilien a un plan; después podrás registrar tu entrada desde aquí.';
    }
  });

  /** Lunes a domingo de la semana en curso, marcando los días con un entrenamiento registrado. */
  protected readonly semana = computed<DiaSemana[]>(() => {
    const p = this.progreso();
    if (!p) return [];
    const entrenados = new Set(this.historial().map((h) => h.performedOn));
    return LETRAS_SEMANA.map((letra, i) => {
      const fecha = new Date(aMs(p.weekStart) + i * 86_400_000).toISOString().slice(0, 10);
      const hecho = entrenados.has(fecha);
      return { letra, hecho, etiqueta: `${letra}: ${hecho ? 'entrenaste' : 'sin entrenamiento'}` };
    });
  });

  protected readonly calendario = computed<DiaCalendario[]>(() => {
    const [anio, mes, hoyDia] = this.hoy().split('-').map(Number);
    const prefijo = `${anio}-${String(mes).padStart(2, '0')}-`;
    const asistidos = new Set(this.ingresos().map((i) => diaDe(i.checkInAt)).filter((f) => f.startsWith(prefijo)));
    const total = new Date(anio, mes, 0).getDate();
    return Array.from({ length: total }, (_, i) => {
      const numero = i + 1;
      const asistio = asistidos.has(prefijo + String(numero).padStart(2, '0'));
      return {
        numero,
        asistio,
        futuro: numero > hoyDia,
        etiqueta: `${numero} de ${MESES[mes - 1]}: ${asistio ? 'con entrada registrada' : 'sin entrada'}`
      };
    });
  });
  protected readonly diasAsistidos = computed(() => this.calendario().filter((d) => d.asistio).length);

  ngOnInit() {
    this.cargar();
  }

  protected cargar() {
    this.cargando.set(true);
    this.error.set(false);
    this.historialListo.set(false);
    this.membresiasEstado.set('cargando');
    this.entrenamientos.progreso().subscribe({
      next: (p) => {
        this.progreso.set(p);
        this.cargarIngresos(p.today);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      }
    });
    this.entrenamientos.pesos().subscribe({ next: (p) => this.pesos.set(p), error: () => undefined });
    this.entrenamientos.historial().subscribe({
      next: (h) => {
        this.historial.set(h);
        this.historialListo.set(true);
      },
      // Sin historial no se sabe si ya entrenó hoy: la tarjeta sigue con lo demás.
      error: () => this.historialListo.set(true)
    });
    this.reservas.listar({ status: 'confirmed' }).subscribe({
      next: (r) => this.reservasConfirmadas.set(r),
      error: () => undefined
    });
    this.membresias.listar().subscribe({
      next: (lista) => {
        this.membresiasLista.set(lista);
        this.membresiasEstado.set('ok');
      },
      error: () => this.membresiasEstado.set('error')
    });
    this.sedesApi.listar().subscribe({
      next: (lista) => {
        const activas = lista.filter((s) => s.active);
        this.sedes.set(activas);
        this.sedeId = activas[0]?.id ?? null;
      },
      error: () => undefined
    });
    this.rutinasApi.listar({ active: true }).subscribe({
      next: (lista) => this.rutinas.set([...lista].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
      error: () => undefined
    });
  }

  private cargarIngresos(hoy: string) {
    this.ingresosListos.set(false);
    this.asistencia.listar({ from: `${hoy.slice(0, 8)}01`, to: hoy }).subscribe({
      next: (lista) => {
        this.ingresos.set(lista);
        this.ingresosListos.set(true);
      },
      error: () => this.ingresosListos.set(true)
    });
  }

  protected registrarEntrada() {
    if (this.sedeId === null || this.enviando()) return;
    this.enviando.set(true);
    this.errorEntrada.set(null);
    this.asistencia.ingresar(this.sedeId).subscribe({
      next: (i) => {
        this.ingresos.update((l) => [i, ...l]);
        this.enviando.set(false);
      },
      error: (e) => {
        this.errorEntrada.set(e.error?.message ?? 'No se pudo registrar tu entrada. Inténtalo de nuevo.');
        this.enviando.set(false);
      }
    });
  }

  protected registrarSalida(i: Ingreso) {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.errorEntrada.set(null);
    this.asistencia.salir(i.id).subscribe({
      next: (actualizado) => {
        this.ingresos.update((l) => l.map((x) => (x.id === actualizado.id ? actualizado : x)));
        this.enviando.set(false);
      },
      error: (e) => {
        this.errorEntrada.set(e.error?.message ?? 'No se pudo registrar tu salida. Inténtalo de nuevo.');
        this.enviando.set(false);
      }
    });
  }

  protected categoriaNivel(r: ResumenRutina): string {
    return [r.category ? ETIQUETA_CATEGORIA[r.category] : null, r.level ? ETIQUETA_NIVEL[r.level] : null]
      .filter(Boolean)
      .join(' · ');
  }

  /** «20 de noviembre»; con el año si no es el actual. */
  protected fechaLargaCorta(fecha: string): string {
    const [a, m, d] = fecha.split('-').map(Number);
    const anioActual = Number(this.hoy().split('-')[0]);
    return `${d} de ${MESES[m - 1]}${a === anioActual ? '' : ' de ' + a}`;
  }

  protected diaCorto(iso: string): string {
    return new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', timeZone: ZONA }).toUpperCase();
  }

  protected hora(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
  }
}
