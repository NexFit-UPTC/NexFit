import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AsistenciaService, Ingreso } from '../core/asistencia.service';
import { EntrenamientosService, Progreso, RegistroPeso, ResumenEntrenamiento } from '../core/entrenamientos.service';
import { Membresia, MembresiasService } from '../core/membresias.service';
import { Reserva, ReservasService } from '../core/reservas.service';
import { ETIQUETA_CATEGORIA, ETIQUETA_NIVEL, Rutina, RutinasService } from '../core/rutinas.service';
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

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const LETRAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const ZONA = 'America/Bogota';

function aMs(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Fecha AAAA-MM-DD en la zona del gimnasio. */
function diaDe(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA });
}

/**
 * Inicio del Cliente (mockup 07): rutina activa, entrada y salida, racha, meta semanal por días, peso, membresía,
 * próximas clases y asistencia del mes. Solo reúne datos que ya entrega la API; si una consulta secundaria falla,
 * esa tarjeta se omite y el resto sigue funcionando.
 */
@Component({
  selector: 'app-inicio',
  imports: [DecimalPipe, FormsModule, RouterLink],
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
    .entrada {
      display: grid;
      gap: var(--espacio-2);
    }
    .entrada select {
      min-height: 44px;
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
    .lista-ejercicios {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--espacio-2);
    }
    .lista-ejercicios li {
      display: grid;
      gap: 2px;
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
        <a class="nf-boton" routerLink="/clases-reservas">Reservar clase</a>
      </div>

      @if (error()) {
        <p class="nf-alerta" role="alert">
          No pudimos cargar tu información.
          <button type="button" class="nf-boton-texto" (click)="cargar()">Reintentar</button>
        </p>
      } @else if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando tu información…</p>
      }

      <div class="inicio-rejilla">
        <div class="inicio-columna">
          <section class="nf-tarjeta" aria-labelledby="t-rutina">
            <p class="nf-eyebrow">Tu rutina activa</p>
            @if (rutina(); as r) {
              <div class="nf-cabecera">
                <h2 id="t-rutina">{{ r.name }}</h2>
                <a class="nf-boton" [routerLink]="['/rutinas', r.id, 'entrenar']">Empezar entrenamiento</a>
              </div>
              <p class="nf-chips">
                @if (r.estimatedMinutes) {
                  <span class="nf-chip">≈ {{ r.estimatedMinutes }} min</span>
                }
                @if (r.estimatedKcal) {
                  <span class="nf-chip">≈ {{ r.estimatedKcal }} kcal</span>
                }
                <span class="nf-chip">{{ r.exercises.length }} {{ r.exercises.length === 1 ? 'ejercicio' : 'ejercicios' }}</span>
                @if (categoriaNivel(r); as cn) {
                  <span class="nf-chip">{{ cn }}</span>
                }
              </p>
              <p class="nf-ayuda">De {{ r.trainerName }}, tu entrenador</p>
              <div class="nf-cabecera">
                <h3>Ejercicios de tu rutina</h3>
                <a routerLink="/rutinas">Ver rutinas</a>
              </div>
              <ul class="lista-ejercicios">
                @for (e of r.exercises; track e.id) {
                  <li>
                    <strong>{{ e.exerciseName }}</strong>
                    <span class="nf-ayuda">
                      {{ e.series }} × {{ e.repetitions }} · descanso {{ e.restSeconds }} s
                      @if (e.muscleGroup) {
                        · {{ e.muscleGroup }}
                      }
                    </span>
                  </li>
                }
              </ul>
            } @else if (!cargando()) {
              <h2 id="t-rutina">Aún no tienes una rutina activa</h2>
              <p class="nf-ayuda">Cuando tu entrenador te asigne una, aparecerá aquí.</p>
            } @else {
              <h2 id="t-rutina">Cargando rutina…</h2>
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="t-clases">
            <div class="nf-cabecera">
              <h2 id="t-clases">Mis próximas clases</h2>
              <a routerLink="/clases-reservas">Ver clases</a>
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
            <section class="nf-tarjeta" aria-labelledby="t-mes">
              <div class="nf-cabecera">
                <h2 id="t-mes">Asistencia de {{ mes() }}</h2>
                <span class="nf-ayuda">
                  {{ diasAsistidos() }} {{ diasAsistidos() === 1 ? 'día' : 'días' }} con entrada registrada
                </span>
              </div>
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
          <section class="nf-tarjeta entrada" aria-labelledby="t-entrada">
            <h2 id="t-entrada">Mi entrada</h2>
            @if (abierta(); as i) {
              <p><span class="nf-insignia exito">Dentro</span></p>
              <p>
                Entraste a las {{ hora(i.checkInAt) }}
                <span class="nf-ayuda">{{ i.branchName }}</span>
              </p>
              <button type="button" class="nf-boton-sec" [disabled]="enviando()" (click)="registrarSalida(i)">Registrar salida</button>
            } @else {
              <p class="nf-ayuda">¿Llegaste al gimnasio? Registra tu entrada y suma a tu asistencia.</p>
              @if (sedes().length > 1) {
                <label class="nf-campo">
                  <span>Sede</span>
                  <select class="nf-entrada" name="sede" [(ngModel)]="sedeId">
                    @for (s of sedes(); track s.id) {
                      <option [ngValue]="s.id">{{ s.name }}</option>
                    }
                  </select>
                </label>
              }
              <button type="button" class="nf-boton" [disabled]="enviando() || sedeId === null" (click)="registrarEntrada()">
                Registrar mi entrada
              </button>
            }
            @if (errorEntrada(); as e) {
              <p class="nf-error-campo" role="alert">{{ e }}</p>
            }
          </section>

          @if (progreso(); as p) {
            <section class="nf-tarjeta" aria-labelledby="t-racha">
              <h2 id="t-racha">Racha</h2>
              <p class="nf-indicador-valor">{{ p.streak | number }} {{ p.streak === 1 ? 'día' : 'días' }}</p>
              <p class="nf-ayuda">Días seguidos con entrenamiento</p>
            </section>

            <section class="nf-tarjeta" aria-labelledby="t-meta">
              <h2 id="t-meta">Meta semanal</h2>
              @if (p.weeklyGoal; as meta) {
                <p class="nf-indicador-valor">{{ p.weekCount }} <small>/ {{ meta }} entrenamientos</small></p>
              } @else {
                <p class="nf-indicador-valor">{{ p.weekCount }} <small>esta semana</small></p>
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

          <section class="nf-tarjeta" aria-labelledby="t-peso">
            <h2 id="t-peso">Peso</h2>
            @if (pesoActual(); as kg) {
              <p class="nf-indicador-valor">{{ kg | number: '1.1-1' }} <small>kg</small></p>
              @if (cambioPeso(); as c) {
                <p class="nf-ayuda">{{ c > 0 ? '+' : '' }}{{ c | number: '1.1-1' }} kg desde el primer registro</p>
              }
            } @else {
              <p class="nf-ayuda">Aún no registras tu peso.</p>
              <a routerLink="/progreso">Registrar mi peso</a>
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="t-plan">
            <h2 id="t-plan">Mi membresía</h2>
            @if (membresia(); as m) {
              <p>
                <strong>{{ m.planName }}</strong>
                <span class="nf-insignia exito">Activa</span>
              </p>
              <p class="dias-restantes">{{ diasRestantes() }} <small>{{ diasRestantes() === 1 ? 'día' : 'días' }}</small></p>
              <p class="nf-ayuda">Vence el {{ fechaCorta(m.endDate) }} · renueva en recepción</p>
            } @else if (!cargando()) {
              <p class="nf-ayuda">No tienes una membresía vigente. Consulta los planes en recepción.</p>
            }
          </section>
        </div>
      </div>
    </section>
  `
})
export class InicioComponent implements OnInit {
  private readonly entrenamientos = inject(EntrenamientosService);
  private readonly rutinas = inject(RutinasService);
  private readonly reservas = inject(ReservasService);
  private readonly membresias = inject(MembresiasService);
  private readonly asistencia = inject(AsistenciaService);
  private readonly sedesApi = inject(SedesService);
  private readonly sesion = inject(SessionService);

  protected readonly progreso = signal<Progreso | null>(null);
  protected readonly pesos = signal<RegistroPeso[]>([]);
  protected readonly historial = signal<ResumenEntrenamiento[]>([]);
  protected readonly rutina = signal<Rutina | null>(null);
  protected readonly reservasConfirmadas = signal<Reserva[]>([]);
  protected readonly membresia = signal<Membresia | null>(null);
  protected readonly ingresos = signal<Ingreso[]>([]);
  protected readonly sedes = signal<Sede[]>([]);
  protected sedeId: number | null = null;

  protected readonly cargando = signal(true);
  protected readonly error = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorEntrada = signal<string | null>(null);

  protected readonly nombre = computed(() => this.sesion.usuario()?.firstName ?? '');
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

  protected readonly diasRestantes = computed(() => {
    const m = this.membresia();
    return m ? Math.max(0, Math.round((aMs(m.endDate) - aMs(this.hoy())) / 86_400_000)) : 0;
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
    this.entrenamientos.historial().subscribe({ next: (h) => this.historial.set(h), error: () => undefined });
    this.reservas.listar({ status: 'confirmed' }).subscribe({
      next: (r) => this.reservasConfirmadas.set(r),
      error: () => undefined
    });
    this.membresias.listar().subscribe({
      next: (lista) => {
        const vigentes = lista.filter((m) => m.effectiveStatus === 'current');
        this.membresia.set(vigentes.sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null);
      },
      error: () => undefined
    });
    this.sedesApi.listar().subscribe({
      next: (lista) => {
        const activas = lista.filter((s) => s.active);
        this.sedes.set(activas);
        this.sedeId = activas[0]?.id ?? null;
      },
      error: () => undefined
    });
    this.rutinas.listar({ active: true }).subscribe({
      next: (lista) => {
        if (lista.length === 0) return;
        const ultima = [...lista].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
        this.rutinas.detalle(ultima.id).subscribe({ next: (r) => this.rutina.set(r), error: () => undefined });
      },
      error: () => undefined
    });
  }

  private cargarIngresos(hoy: string) {
    this.asistencia.listar({ from: `${hoy.slice(0, 8)}01`, to: hoy }).subscribe({
      next: (lista) => this.ingresos.set(lista),
      error: () => undefined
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

  protected categoriaNivel(r: Rutina): string {
    return [r.category ? ETIQUETA_CATEGORIA[r.category] : null, r.level ? ETIQUETA_NIVEL[r.level] : null]
      .filter(Boolean)
      .join(' · ');
  }

  protected fechaCorta(fecha: string): string {
    const [, m, d] = fecha.split('-').map(Number);
    return `${d} ${MESES[m - 1].slice(0, 3)}`;
  }

  protected diaCorto(iso: string): string {
    return new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', timeZone: ZONA }).toUpperCase();
  }

  protected hora(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
  }
}
