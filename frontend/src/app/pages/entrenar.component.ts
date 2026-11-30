import { Component, computed, DestroyRef, ElementRef, HostListener, inject, OnInit, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { Ejercicio, EjerciciosService } from '../core/ejercicios.service';
import { EntrenamientosService } from '../core/entrenamientos.service';
import { fotosEjercicio, ilustracionEjercicio, usarRespaldo } from '../core/imagenes';
import { SessionService } from '../core/session.service';
import { EjercicioDeRutina, Rutina, RutinasService } from '../core/rutinas.service';

function reloj(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Cardio y movilidad no tienen repeticiones con sentido y el modelo no guarda su duración (solo series, repeticiones
 * y descanso), así que se muestran solo las series. La regla es el grupo muscular del ejercicio, no la categoría de la
 * rutina: una rutina de cardio puede traer un crunch, y una de fuerza un estiramiento.
 */
export function sinRepeticiones(grupo: string | null): boolean {
  const g = (grupo ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
  return g === 'cardio' || g === 'movilidad';
}

/**
 * Entrenando (mockup 09): cronómetro y descanso en el front, una serie a la vez, imagen y descripción de cada
 * ejercicio, y al terminar un POST /workouts con los ejercicios completos (todas sus series). Las descripciones se
 * piden una sola vez por ejercicio al cargar.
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
    .ejercicio-fotos {
      position: relative;
      margin: 0;
      width: 100%;
      aspect-ratio: 3 / 2;
      max-height: 320px;
      overflow: hidden;
      background: var(--fondo);
      border-radius: var(--radio);
    }
    .ejercicio-fotos img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 0.45s ease;
    }
    .ejercicio-fotos img.visible {
      opacity: 1;
    }
    @media (prefers-reduced-motion: reduce) {
      .ejercicio-fotos img {
        transition: none;
      }
    }
    .serie-actual {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: var(--espacio-2);
    }
    .serie-actual strong {
      font-family: var(--fuente-titulo);
      font-size: 1.5rem;
    }
    .series-pasos {
      display: flex;
      gap: var(--espacio-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .series-pasos li {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      font-size: 0.8125rem;
      font-weight: 700;
      border: 1px solid var(--borde);
      border-radius: 50%;
    }
    .series-pasos li.hecho {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .series-pasos li.actual {
      border: 2px solid var(--texto);
    }
    .datos-serie {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: var(--espacio-2);
      margin: 0;
    }
    .datos-serie.sin-repeticiones {
      grid-template-columns: repeat(2, 1fr);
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
      padding: var(--espacio-2) var(--espacio-3);
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 12px;
    }
    .descanso p {
      margin: 0;
    }
    .detalle-descanso {
      display: block;
      font-size: 0.875rem;
    }
    .descanso strong {
      font-family: var(--fuente-titulo);
      font-size: 1.5rem;
      font-variant-numeric: tabular-nums;
    }
    .ya-hecho {
      margin: 0;
      padding: var(--espacio-2) var(--espacio-3);
      font-weight: 600;
      border: 1px solid var(--borde);
      border-radius: 12px;
    }
    .navegacion {
      display: flex;
      gap: var(--espacio-2);
      flex-wrap: wrap;
    }
    .pendientes {
      margin: 0 0 var(--espacio-3);
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--espacio-1);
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
    .velo {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: grid;
      place-items: center;
      padding: var(--espacio-3);
      background: color-mix(in srgb, var(--texto) 55%, transparent);
    }
    .dialogo {
      display: grid;
      gap: var(--espacio-3);
      width: min(100%, 440px);
      padding: var(--espacio-4);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .dialogo h2,
    .dialogo p {
      margin: 0;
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
            <p class="nf-ayuda">Estimado ≈ {{ min }} min</p>
          }
        </div>
        <button #botonSalir type="button" class="nf-boton-sec" (click)="salir()">Salir</button>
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
          <div class="navegacion">
            <a class="nf-boton" routerLink="/progreso">Ver mi progreso</a>
            <a class="nf-boton-sec" routerLink="/inicio">Volver al inicio</a>
          </div>
        </section>
      } @else if (rutina(); as r) {
        @if (todosHechos()) {
          <section class="nf-tarjeta" aria-labelledby="t-cierre">
            <p class="nf-eyebrow">Rutina completa</p>
            <h2 id="t-cierre">¡Terminaste todos los ejercicios!</h2>
            <p>Llevas {{ relojTotal() }}. Guarda el entrenamiento para que cuente en tu racha y en tu meta semanal.</p>
            @if (errorGuardar(); as g) {
              <p class="nf-error-campo" role="alert">{{ g }}</p>
            }
            <div class="navegacion">
              <button type="button" class="nf-boton" [disabled]="guardando()" (click)="terminar()">Guardar entrenamiento</button>
            </div>
          </section>
        } @else if (actual(); as e) {
          <div class="entrenando">
            <section class="nf-tarjeta" aria-labelledby="t-ejercicio">
              <div class="tiempos">
                <span class="reloj" role="timer" aria-label="Tiempo de entrenamiento">{{ relojTotal() }}</span>
                <button type="button" class="nf-boton-sec" (click)="alternarPausa()">{{ pausado() ? 'Reanudar' : 'Pausar' }}</button>
              </div>
              <p class="nf-ayuda">
                Ejercicio {{ indice() + 1 }} de {{ r.exercises.length }}
                @if (e.muscleGroup) {
                  · {{ e.muscleGroup }}
                }
              </p>
              <h2 id="t-ejercicio">{{ e.exerciseName }}</h2>
              <figure class="ejercicio-fotos">
                @for (src of fotos(e); track src; let i = $index) {
                  <img [src]="src" [class.visible]="i === cuadro() % fotos(e).length"
                       [attr.alt]="i === 0 ? 'Persona haciendo ' + e.exerciseName : ''"
                       [attr.aria-hidden]="i === 0 ? null : 'true'" (error)="respaldo($event, e)" />
                }
              </figure>
              <div class="serie-actual">
                @if (ejercicioHecho(e)) {
                  <strong>Ejercicio completo</strong>
                } @else {
                  <strong>Serie {{ serieActual(e) }} de {{ e.series }}</strong>
                }
                <ol class="series-pasos" [attr.aria-label]="seriesHechasDe(e) + ' de ' + e.series + ' series hechas'">
                  @for (n of numerosDeSerie(e); track n) {
                    <li [class.hecho]="n <= seriesHechasDe(e)" [class.actual]="n === serieActual(e) && !ejercicioHecho(e)">
                      {{ n <= seriesHechasDe(e) ? '✓' : n }}
                    </li>
                  }
                </ol>
              </div>
              <dl class="datos-serie" [class.sin-repeticiones]="sinReps(e)">
                <div><dt>Series</dt><dd>{{ e.series }}</dd></div>
                @if (!sinReps(e)) {
                  <div><dt>Repeticiones</dt><dd>{{ e.repetitions }}</dd></div>
                }
                <div><dt>Descanso</dt><dd>{{ e.restSeconds }} s</dd></div>
              </dl>
              @if (descanso() > 0) {
                <div class="descanso" role="status">
                  <p>
                    <strong>Descansa o salta el descanso</strong>
                    <span class="detalle-descanso">{{ descansoEtiqueta() }}</span>
                  </p>
                  <strong aria-hidden="true">{{ descanso() }} s</strong>
                </div>
              }
              @if (descripcion(e.exerciseId); as texto) {
                <h3>Cómo hacerlo</h3>
                <p>{{ texto }}</p>
              }
              <div class="navegacion">
                <button type="button" class="nf-boton-sec" [disabled]="indice() === 0" (click)="ir(indice() - 1)">Anterior</button>
                <button type="button" class="nf-boton-sec" [disabled]="esUltimo()" (click)="ir(indice() + 1)">Siguiente</button>
                @if (descanso() > 0) {
                  <button type="button" class="nf-boton" (click)="saltarDescanso()">Saltar descanso</button>
                } @else if (ejercicioHecho(e)) {
                  <button type="button" class="nf-boton" disabled>Ejercicio ya hecho</button>
                } @else {
                  <button type="button" class="nf-boton" (click)="listo()">Listo: serie {{ serieActual(e) }}</button>
                }
              </div>
            </section>

            <section class="nf-tarjeta" aria-labelledby="t-lista">
              <div class="nf-cabecera">
                <h2 id="t-lista">Ejercicios</h2>
                <span class="nf-ayuda">{{ hechos().size }} de {{ r.exercises.length }} listos</span>
              </div>
              <ol class="pendientes">
                @for (x of r.exercises; track x.id; let i = $index) {
                  <li [class.hecho]="ejercicioHecho(x)">
                    <button type="button" [attr.aria-current]="i === indice() ? 'step' : null" (click)="ir(i)">
                      <span class="marca-hecho" aria-hidden="true">{{ ejercicioHecho(x) ? '✓' : i + 1 }}</span>
                      <span>
                        <strong>{{ x.exerciseName }}</strong>
                        <span class="nf-ayuda">
                          {{ resumen(x) }}
                          @if (x.muscleGroup) {
                            · {{ x.muscleGroup }}
                          }
                          {{ ejercicioHecho(x) ? '· listo' : seriesHechasDe(x) > 0 ? '· ' + seriesHechasDe(x) + ' de ' + x.series + ' series' : '' }}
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
                {{ hechos().size === 0 ? 'Termina al menos un ejercicio para guardarlo. ' : '' }}Se guardan los ejercicios con todas sus
                series hechas y suma a tu racha y a tu meta semanal.
              </p>
            </section>
          </div>
        } @else {
          <p class="nf-vacio">Esta rutina no tiene ejercicios.</p>
        }
      }

      @if (confirmandoSalida()) {
        <div class="velo">
          <div
            #dialogo
            class="dialogo"
            role="dialog"
            aria-modal="true"
            aria-labelledby="t-salir"
            aria-describedby="d-salir"
            (keydown)="teclaEnDialogo($event)"
          >
            <h2 id="t-salir">¿Salir sin guardar?</h2>
            <p id="d-salir">Si sales ahora pierdes lo que marcaste en este entrenamiento y no cuenta para tu racha.</p>
            <div class="navegacion">
              <button #seguir type="button" class="nf-boton" (click)="cerrarDialogo()">Seguir entrenando</button>
              <button type="button" class="nf-boton-sec" (click)="salirSinGuardar()">Salir sin guardar</button>
            </div>
          </div>
        </div>
      }
    </section>
  `
})
export class EntrenarComponent implements OnInit {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly rutinas = inject(RutinasService);
  private readonly ejercicios = inject(EjerciciosService);
  private readonly entrenamientos = inject(EntrenamientosService);
  private readonly destruir = inject(DestroyRef);
  /** Cuadro visible de la animación del ejercicio. */
  protected readonly cuadro = signal(0);
  private readonly sesion = inject(SessionService);

  private readonly botonSalir = viewChild<ElementRef<HTMLButtonElement>>('botonSalir');
  private readonly botonSeguir = viewChild<ElementRef<HTMLButtonElement>>('seguir');
  private readonly cajaDialogo = viewChild<ElementRef<HTMLElement>>('dialogo');

  protected readonly rutina = signal<Rutina | null>(null);
  protected readonly detalles = signal<Map<number, Ejercicio>>(new Map());
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly indice = signal(0);
  /** Series terminadas por ejercicio de la rutina (id de routine_exercises). */
  protected readonly progresoSeries = signal<Record<number, number>>({});
  protected readonly segundos = signal(0);
  protected readonly pausado = signal(false);
  protected readonly descanso = signal(0);
  protected readonly descansoEtiqueta = signal('');
  protected readonly guardando = signal(false);
  protected readonly errorGuardar = signal<string | null>(null);
  protected readonly confirmandoSalida = signal(false);
  protected readonly terminado = signal<{ hechos: number; total: number; duracion: string } | null>(null);

  protected readonly relojTotal = computed(() => reloj(this.segundos()));
  protected readonly actual = computed(() => this.rutina()?.exercises[this.indice()] ?? null);
  protected readonly esUltimo = computed(() => this.indice() >= (this.rutina()?.exercises.length ?? 1) - 1);
  /** Ejercicios con todas sus series hechas. */
  protected readonly hechos = computed(() => {
    const progreso = this.progresoSeries();
    return new Set((this.rutina()?.exercises ?? []).filter((e) => (progreso[e.id] ?? 0) >= e.series).map((e) => e.id));
  });
  protected readonly todosHechos = computed(() => {
    const total = this.rutina()?.exercises.length ?? 0;
    return total > 0 && this.hechos().size === total;
  });
  /** ¿Hay algo que perder al salir? Cualquier serie marcada, aunque su ejercicio no esté completo. */
  private readonly hayProgreso = computed(() => Object.values(this.progresoSeries()).some((n) => n > 0));

  ngOnInit() {
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    const reloj$ = setInterval(() => {
      // El cronómetro cuenta desde que la rutina cargó y se detiene en la pantalla de cierre.
      const entrenando = !this.cargando() && this.rutina() !== null && !this.todosHechos() && !this.terminado();
      if (!this.pausado() && entrenando) this.segundos.update((s) => s + 1);
      if (this.descanso() > 0 && !this.pausado()) this.descanso.update((d) => d - 1);
    }, 1000);
    this.destruir.onDestroy(() => clearInterval(reloj$));

    // Alterna las dos fotos del ejercicio; quieto si la persona pidió menos movimiento.
    const quieto = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto) {
      const cuadros$ = setInterval(() => this.cuadro.update((c) => c + 1), 1200);
      this.destruir.onDestroy(() => clearInterval(cuadros$));
    }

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
    // Sin descripción devuelve vacío: la pantalla oculta el bloque en vez de mostrarlo como error.
    return this.detalles().get(exerciseId)?.description?.trim() ?? '';
  }

  /** Fotos del ejercicio: posición inicial y final, que se alternan para mostrar el movimiento (NEX-162). */
  protected fotos(e: { exerciseId: number; exerciseName: string; imageUrl: string | null; muscleGroup: string | null }): string[] {
    return fotosEjercicio({
      imageUrl: e.imageUrl ?? this.detalles().get(e.exerciseId)?.imageUrl ?? null,
      muscleGroup: e.muscleGroup,
      exerciseName: e.exerciseName
    });
  }

  protected respaldo(evento: Event, e: { muscleGroup: string | null }) {
    usarRespaldo(evento, ilustracionEjercicio(e));
  }

  protected sinReps(e: EjercicioDeRutina): boolean {
    return sinRepeticiones(e.muscleGroup);
  }

  /** «4 series · 10 repeticiones · descanso 90 s»; sin repeticiones en cardio y movilidad. */
  protected resumen(e: EjercicioDeRutina): string {
    const series = `${e.series} ${e.series === 1 ? 'serie' : 'series'}`;
    return this.sinReps(e) ? `${series} · descanso ${e.restSeconds} s` : `${series} × ${e.repetitions} · descanso ${e.restSeconds} s`;
  }

  protected seriesHechasDe(e: EjercicioDeRutina): number {
    return Math.min(this.progresoSeries()[e.id] ?? 0, e.series);
  }

  protected ejercicioHecho(e: EjercicioDeRutina): boolean {
    return this.seriesHechasDe(e) >= e.series;
  }

  /** Número de la serie que toca hacer (1 a series). */
  protected serieActual(e: EjercicioDeRutina): number {
    return Math.min(this.seriesHechasDe(e) + 1, e.series);
  }

  protected numerosDeSerie(e: EjercicioDeRutina): number[] {
    return Array.from({ length: e.series }, (_, i) => i + 1);
  }

  protected alternarPausa() {
    this.pausado.update((p) => !p);
  }

  protected saltarDescanso() {
    this.descanso.set(0);
  }

  /** Cambiar de ejercicio no cancela el descanso: así no se puede esquivar yendo a otro ejercicio. */
  protected ir(i: number) {
    const total = this.rutina()?.exercises.length ?? 0;
    if (i < 0 || i >= total) return;
    this.indice.set(i);
  }

  /** Marca la serie en curso. No hace nada durante el descanso ni si el ejercicio ya está completo. */
  protected listo() {
    const e = this.actual();
    if (!e || this.descanso() > 0 || this.ejercicioHecho(e) || this.terminado()) return;
    const hechas = this.seriesHechasDe(e) + 1;
    this.progresoSeries.update((p) => ({ ...p, [e.id]: hechas }));
    if (hechas < e.series) {
      this.descansoEtiqueta.set(`Entre series: sigue la serie ${hechas + 1} de ${e.series}`);
      this.descanso.set(e.restSeconds);
      return;
    }
    // Ejercicio completo: si era el último pendiente aparece el cierre; si no, pasa al siguiente pendiente.
    if (this.todosHechos()) {
      this.descanso.set(0);
      return;
    }
    const siguiente = this.siguientePendiente(this.indice());
    if (siguiente !== null) {
      this.indice.set(siguiente);
      this.descansoEtiqueta.set(`Entre ejercicios: sigue «${this.rutina()!.exercises[siguiente].exerciseName}»`);
      this.descanso.set(e.restSeconds);
    }
  }

  /** El primer ejercicio sin terminar después del actual; si no hay, el primero sin terminar desde el inicio. */
  private siguientePendiente(desde: number): number | null {
    const lista = this.rutina()?.exercises ?? [];
    for (let k = 1; k <= lista.length; k++) {
      const i = (desde + k) % lista.length;
      if (!this.ejercicioHecho(lista[i])) return i;
    }
    return null;
  }

  protected terminar() {
    const r = this.rutina();
    if (!r || this.hechos().size === 0 || this.guardando() || this.terminado()) return;
    this.guardando.set(true);
    this.errorGuardar.set(null);
    this.entrenamientos.registrar(r.id, [...this.hechos()]).subscribe({
      next: () => {
        this.terminado.set({ hechos: this.hechos().size, total: r.exercises.length, duracion: this.relojTotal() });
        this.guardando.set(false);
      },
      error: (e) => {
        this.errorGuardar.set(e.error?.message ?? 'No se pudo guardar el entrenamiento. Inténtalo de nuevo.');
        this.guardando.set(false);
      }
    });
  }

  /** ¿Se perdería algo al irse? Series marcadas sin guardar, con la sesión viva (con la sesión vencida no hay cómo guardar). */
  private readonly salidaConfirmada = signal(false);
  private readonly hayQuePerder = computed(
    () => this.hayProgreso() && !this.terminado() && this.sesion.estado() !== 'anonimo' && !this.salidaConfirmada()
  );
  private resolverSalida: ((puede: boolean) => void) | null = null;

  /** Lo llama la ruta (entrenandoGuard) al salir por Atrás, el menú o un enlace. */
  puedeSalir(): boolean | Promise<boolean> {
    if (!this.hayQuePerder()) return true;
    return new Promise<boolean>((resolver) => {
      this.resolverSalida = resolver;
      this.abrirDialogo();
    });
  }

  /** Recargar o cerrar la pestaña también pierde el progreso: el navegador pregunta (no se puede personalizar su texto). */
  @HostListener('window:beforeunload', ['$event'])
  protected avisarAlRecargar(evento: BeforeUnloadEvent) {
    if (this.hayQuePerder()) evento.preventDefault();
  }

  /** «Salir» pregunta solo si hay algo marcado y sin guardar. */
  protected salir() {
    if (!this.hayQuePerder()) {
      void this.router.navigateByUrl('/inicio');
      return;
    }
    this.abrirDialogo();
  }

  private abrirDialogo() {
    this.confirmandoSalida.set(true);
    // El foco entra al diálogo en la opción segura una vez que se pintó.
    queueMicrotask(() => setTimeout(() => this.botonSeguir()?.nativeElement.focus()));
  }

  protected cerrarDialogo() {
    this.confirmandoSalida.set(false);
    this.resolverSalida?.(false);
    this.resolverSalida = null;
    setTimeout(() => this.botonSalir()?.nativeElement.focus());
  }

  protected salirSinGuardar() {
    this.confirmandoSalida.set(false);
    this.salidaConfirmada.set(true);
    if (this.resolverSalida) {
      // La salida ya estaba en marcha (Atrás, menú, enlace): solo se deja continuar.
      this.resolverSalida(true);
      this.resolverSalida = null;
      return;
    }
    void this.router.navigateByUrl('/inicio');
  }

  /** Escape cierra; Tab y Mayús+Tab dan la vuelta dentro del diálogo para que el foco no se escape a la página. */
  protected teclaEnDialogo(evento: KeyboardEvent) {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cerrarDialogo();
      return;
    }
    if (evento.key !== 'Tab') return;
    const enfocables = Array.from(this.cajaDialogo()?.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
    if (enfocables.length === 0) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    const activo = document.activeElement;
    if (evento.shiftKey && activo === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && activo === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  }
}
