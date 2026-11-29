import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Ejercicio, EjerciciosService } from '../core/ejercicios.service';
import { EntrenamientosService } from '../core/entrenamientos.service';
import { imagenEjercicio } from '../core/imagenes';
import { Rutina, RutinasService } from '../core/rutinas.service';

function reloj(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Radio del anillo de descanso (SVG 44×44) y su circunferencia, en las mismas unidades. */
const RADIO_ANILLO = 18;
const CIRCUNFERENCIA_ANILLO = 2 * Math.PI * RADIO_ANILLO;

/**
 * Entrenando (mockup 09): cronómetro y descanso en el front, imagen y descripción de cada ejercicio, y al terminar
 * un POST /workouts con los ejercicios marcados. Las descripciones se piden una sola vez por ejercicio al cargar.
 */
@Component({
  selector: 'app-entrenar',
  imports: [RouterLink],
  styles: `
    .entrenando {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .tiempos {
      display: flex;
      align-items: center;
      gap: var(--espacio-2);
      flex-wrap: wrap;
    }
    .reloj {
      font-family: var(--fuente-titulo);
      font-size: 2.5rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .ejercicio-imagen {
      width: 100%;
      max-height: 260px;
      object-fit: contain;
      background: var(--fondo);
      border-radius: var(--radio);
    }
    .datos-serie {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--espacio-2);
      margin: 0;
    }
    .datos-serie div {
      padding: var(--espacio-2);
      border: 1px solid var(--borde);
      border-radius: 12px;
    }
    .datos-serie dt {
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .datos-serie dd {
      margin: 0;
      font-family: var(--fuente-titulo);
      font-size: 1.5rem;
      font-weight: 700;
    }
    .descanso {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-2);
      flex-wrap: wrap;
      padding: var(--espacio-2) var(--espacio-3);
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 12px;
    }
    .descanso strong {
      font-family: var(--fuente-titulo);
      font-size: 1.5rem;
      font-variant-numeric: tabular-nums;
    }
    .anillo {
      flex: none;
      transform: rotate(-90deg);
    }
    .anillo circle {
      fill: none;
      stroke-width: 4;
    }
    .anillo-fondo {
      stroke: var(--sobre-acento);
      stroke-opacity: 0.25;
    }
    .anillo-progreso {
      stroke: var(--sobre-acento);
      stroke-linecap: round;
    }
    .pausa-aviso {
      display: inline-block;
      margin: var(--espacio-2) 0 0;
      padding: var(--espacio-1) var(--espacio-2);
      font-weight: 600;
      color: var(--texto);
      border: 1px solid var(--borde);
      border-radius: 12px;
    }
    .navegacion {
      display: flex;
      gap: var(--espacio-2);
      flex-wrap: wrap;
    }
    .pendientes {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--espacio-1);
    }
    .pendientes {
      margin-bottom: var(--espacio-3);
    }
    .pendientes strong,
    .pendientes .nf-ayuda {
      display: block;
    }
    .pendientes button {
      display: flex;
      align-items: center;
      gap: var(--espacio-2);
      width: 100%;
      min-height: 56px;
      padding: var(--espacio-1) var(--espacio-2);
      font: inherit;
      color: var(--texto);
      text-align: left;
      background: transparent;
      border: 1px solid var(--borde);
      border-radius: 12px;
      cursor: pointer;
    }
    .pendientes button[aria-current='step'] {
      border-color: var(--texto);
      box-shadow: 0 0 0 1px var(--texto);
    }
    .marca-hecho {
      display: grid;
      place-items: center;
      flex: none;
      width: 24px;
      height: 24px;
      font-size: 0.8125rem;
      font-weight: 700;
      border: 1px solid var(--borde);
      border-radius: 50%;
    }
    .hecho .marca-hecho {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    @media (max-width: 1100px) {
      .entrenando {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <div>
          <p class="nf-eyebrow">Entrenando</p>
          <h1>{{ rutina()?.name ?? 'Tu rutina' }}</h1>
          @if (rutina()?.estimatedMinutes; as min) {
            <p class="nf-ayuda">Estimado ≈ {{ min }}:00</p>
          }
        </div>
        <a class="nf-boton-sec" routerLink="/inicio">Salir</a>
      </div>

      @if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando tu rutina…</p>
      } @else if (error(); as e) {
        <p class="nf-alerta" role="alert">
          {{ e }}
          <a routerLink="/rutinas">Volver a mis rutinas</a>
        </p>
      } @else if (terminado(); as t) {
        <section class="nf-tarjeta" aria-labelledby="t-fin">
          <h2 id="t-fin">Entrenamiento guardado</h2>
          <p>
            Marcaste {{ t.hechos }} de {{ t.total }} ejercicios en {{ t.duracion }}. Ya cuenta para tu racha y tu meta semanal.
          </p>
          <dl class="datos-serie">
            <div><dt>Tiempo total</dt><dd>{{ t.duracion }}</dd></div>
            <div><dt>Ejercicios listos</dt><dd>{{ t.hechos }} de {{ t.total }}</dd></div>
            <div><dt>Series completadas</dt><dd>{{ t.series }}</dd></div>
          </dl>
          <div class="navegacion">
            <a class="nf-boton" routerLink="/progreso">Ver mi progreso</a>
            <a class="nf-boton-sec" routerLink="/inicio">Volver al inicio</a>
          </div>
        </section>
      } @else if (rutina(); as r) {
        @if (actual(); as e) {
          <div class="entrenando">
            <section class="nf-tarjeta" aria-labelledby="t-ejercicio">
              <div class="tiempos">
                <span class="reloj" role="timer" aria-label="Tiempo de entrenamiento">{{ relojTotal() }}</span>
                <button type="button" class="nf-boton-sec" [attr.aria-pressed]="pausado()" (click)="alternarPausa()">{{ pausado() ? 'Reanudar' : 'Pausar' }}</button>
              </div>
              @if (pausado()) {
                <p class="pausa-aviso" role="status">Pausado: el cronómetro está detenido.</p>
              }
              <p class="nf-ayuda">
                Ejercicio {{ indice() + 1 }} de {{ r.exercises.length }}
                @if (e.muscleGroup) {
                  · {{ e.muscleGroup }}
                }
              </p>
              <h2 id="t-ejercicio">{{ e.exerciseName }}</h2>
              <img class="ejercicio-imagen" [src]="imagen(e)" [alt]="'Ilustración de ' + e.exerciseName" />
              <dl class="datos-serie">
                <div><dt>Series</dt><dd>{{ e.series }}</dd></div>
                <div><dt>Repeticiones</dt><dd>{{ e.repetitions }}</dd></div>
                <div><dt>Descanso</dt><dd>{{ e.restSeconds }} s</dd></div>
              </dl>
              @if (descanso() > 0) {
                <div class="descanso" role="status">
                  <svg class="anillo" width="44" height="44" viewBox="0 0 44 44" role="progressbar" aria-label="Descanso restante"
                    [attr.aria-valuemin]="0" [attr.aria-valuemax]="descansoTotal()" [attr.aria-valuenow]="descanso()">
                    <circle class="anillo-fondo" cx="22" cy="22" r="18" />
                    <circle class="anillo-progreso" cx="22" cy="22" r="18"
                      [attr.stroke-dasharray]="circunferencia" [attr.stroke-dashoffset]="anilloOffset()" />
                  </svg>
                  <span>Descansa antes de continuar</span>
                  <strong>{{ descanso() }} s</strong>
                  <button type="button" class="nf-boton-sec" (click)="masDescanso()" aria-label="Sumar 15 segundos al descanso">+15 s</button>
                  <button type="button" class="nf-boton-sec" (click)="saltarDescanso()">Saltar descanso</button>
                </div>
              }
              <h3>Cómo hacerlo</h3>
              <p>{{ descripcion(e.exerciseId) }}</p>
              <div class="navegacion">
                <button type="button" class="nf-boton-sec" [disabled]="indice() === 0" (click)="ir(indice() - 1)">Anterior</button>
                <button type="button" class="nf-boton" (click)="listoSiguiente()">
                  {{ esUltimo() ? 'Listo' : 'Listo, siguiente' }}
                </button>
              </div>
            </section>

            <section class="nf-tarjeta" aria-labelledby="t-lista">
              <div class="nf-cabecera">
                <h2 id="t-lista">Ejercicios</h2>
                <span class="nf-ayuda">{{ hechos().size }} de {{ r.exercises.length }} listos</span>
              </div>
              <ol class="pendientes">
                @for (x of r.exercises; track x.id; let i = $index) {
                  <li [class.hecho]="hechos().has(x.id)">
                    <button type="button" [attr.aria-current]="i === indice() ? 'step' : null" (click)="ir(i)">
                      <span class="marca-hecho" aria-hidden="true">{{ hechos().has(x.id) ? '✓' : i + 1 }}</span>
                      <span>
                        <strong>{{ x.exerciseName }}</strong>
                        <span class="nf-ayuda">
                          {{ x.series }} × {{ x.repetitions }} · descanso {{ x.restSeconds }} s
                          @if (x.muscleGroup) {
                            · {{ x.muscleGroup }}
                          }
                          {{ hechos().has(x.id) ? '· listo' : '' }}
                        </span>
                      </span>
                    </button>
                  </li>
                }
              </ol>
              @if (errorGuardar(); as g) {
                <p class="nf-error-campo" role="alert">{{ g }}</p>
              }
              <button type="button" class="nf-boton nf-boton-ancho" [disabled]="hechos().size === 0 || guardando()" (click)="terminar()">
                Terminar entrenamiento
              </button>
              <p class="nf-ayuda">
                {{ hechos().size === 0 ? 'Marca al menos un ejercicio para guardarlo. ' : '' }}Se guardan los ejercicios marcados y suma a tu racha
                y a tu meta semanal.
              </p>
            </section>
          </div>
        } @else {
          <p class="nf-vacio">Esta rutina no tiene ejercicios.</p>
        }
      }
    </section>
  `
})
export class EntrenarComponent implements OnInit {
  private readonly ruta = inject(ActivatedRoute);
  private readonly rutinas = inject(RutinasService);
  private readonly ejercicios = inject(EjerciciosService);
  private readonly entrenamientos = inject(EntrenamientosService);
  private readonly destruir = inject(DestroyRef);

  protected readonly rutina = signal<Rutina | null>(null);
  protected readonly detalles = signal<Map<number, Ejercicio>>(new Map());
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly indice = signal(0);
  protected readonly hechos = signal<Set<number>>(new Set());
  protected readonly segundos = signal(0);
  protected readonly pausado = signal(false);
  protected readonly descanso = signal(0);
  protected readonly descansoTotal = signal(0);
  protected readonly guardando = signal(false);
  protected readonly errorGuardar = signal<string | null>(null);
  protected readonly terminado = signal<{ hechos: number; total: number; duracion: string; series: number } | null>(null);

  protected readonly relojTotal = computed(() => reloj(this.segundos()));
  protected readonly actual = computed(() => this.rutina()?.exercises[this.indice()] ?? null);
  protected readonly esUltimo = computed(() => this.indice() >= (this.rutina()?.exercises.length ?? 1) - 1);
  protected readonly circunferencia = CIRCUNFERENCIA_ANILLO;
  /** Fracción de descanso restante (1 al empezar, 0 al agotarse); el anillo la dibuja sin animación CSS. */
  protected readonly progresoDescanso = computed(() => {
    const total = this.descansoTotal();
    return total > 0 ? Math.min(1, Math.max(0, this.descanso() / total)) : 0;
  });
  protected readonly anilloOffset = computed(() => CIRCUNFERENCIA_ANILLO * (1 - this.progresoDescanso()));

  ngOnInit() {
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    const reloj$ = setInterval(() => {
      if (!this.pausado() && !this.terminado()) this.segundos.update((s) => s + 1);
      if (this.descanso() > 0) this.descanso.update((d) => d - 1);
    }, 1000);
    this.destruir.onDestroy(() => clearInterval(reloj$));

    this.rutinas.detalle(id).subscribe({
      next: (r) => {
        if (!r.active) {
          this.error.set('Esta rutina está archivada. Pídele a tu entrenador que te asigne otra.');
          this.cargando.set(false);
          return;
        }
        this.rutina.set(r);
        this.cargarDescripciones(r);
      },
      error: (e) => {
        this.error.set(e.status === 404 ? 'No encontramos esa rutina.' : 'No pudimos cargar la rutina. Inténtalo de nuevo.');
        this.cargando.set(false);
      }
    });
  }

  /** Una sola petición por ejercicio distinto, en paralelo; si una falla, ese ejercicio queda sin descripción. */
  private cargarDescripciones(r: Rutina) {
    const ids = [...new Set(r.exercises.map((e) => e.exerciseId))];
    if (ids.length === 0) {
      this.cargando.set(false);
      return;
    }
    forkJoin(ids.map((id) => this.ejercicios.detalle(id).pipe(catchError(() => of(null))))).subscribe((lista) => {
      this.detalles.set(new Map(lista.filter((x): x is Ejercicio => x !== null).map((x) => [x.id, x])));
      this.cargando.set(false);
    });
  }

  protected descripcion(exerciseId: number): string {
    return this.detalles().get(exerciseId)?.description?.trim() || 'Este ejercicio no tiene descripción.';
  }

  protected imagen(e: { exerciseId: number; imageUrl: string | null; muscleGroup: string | null }): string {
    return imagenEjercicio({ imageUrl: e.imageUrl ?? this.detalles().get(e.exerciseId)?.imageUrl ?? null, muscleGroup: e.muscleGroup });
  }

  protected alternarPausa() {
    this.pausado.update((p) => !p);
  }

  protected saltarDescanso() {
    this.descanso.set(0);
    this.descansoTotal.set(0);
  }

  protected masDescanso() {
    this.descanso.update((d) => d + 15);
    this.descansoTotal.update((t) => t + 15);
  }

  protected ir(i: number) {
    const total = this.rutina()?.exercises.length ?? 0;
    if (i < 0 || i >= total) return;
    this.indice.set(i);
    this.descanso.set(0);
    this.descansoTotal.set(0);
  }

  protected listoSiguiente() {
    const e = this.actual();
    if (!e) return;
    this.hechos.update((s) => new Set(s).add(e.id));
    if (this.esUltimo()) {
      this.descanso.set(0);
      this.descansoTotal.set(0);
      return;
    }
    this.indice.update((i) => i + 1);
    this.descanso.set(e.restSeconds);
    this.descansoTotal.set(e.restSeconds);
  }

  protected terminar() {
    const r = this.rutina();
    if (!r || this.hechos().size === 0 || this.guardando()) return;
    this.guardando.set(true);
    this.errorGuardar.set(null);
    this.entrenamientos.registrar(r.id, [...this.hechos()]).subscribe({
      next: () => {
        const marcados = new Set(this.hechos());
        const series = r.exercises.filter((e) => marcados.has(e.id)).reduce((n, e) => n + e.series, 0);
        this.terminado.set({ hechos: this.hechos().size, total: r.exercises.length, duracion: this.relojTotal(), series });
        this.guardando.set(false);
      },
      error: (e) => {
        this.errorGuardar.set(e.error?.message ?? 'No se pudo guardar el entrenamiento. Inténtalo de nuevo.');
        this.guardando.set(false);
      }
    });
  }
}
