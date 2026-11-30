import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EntrenamientosService, Progreso, RegistroPeso, ResumenEntrenamiento } from '../core/entrenamientos.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ilustracionEjercicio, imagenEjercicio, usarRespaldo } from '../core/imagenes';
import { ResumenRutina, Rutina, RutinasService } from '../core/rutinas.service';

const METAS = [1, 2, 3, 4, 5, 6, 7];
const ANCHO = 640;
const ALTO = 280;
/** Espacio para los valores del eje de kg (izquierda), las fechas (abajo) y el aire de los bordes. */
const IZQ = 56;
const DER = 24;
const ARRIBA = 24;
const ABAJO = 48;
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «7 nov 2026» a partir de AAAA-MM-DD, sin depender del idioma del navegador. */
export function fechaCorta(f: string): string {
  const [a, m, d] = f.split('-').map(Number);
  return `${d} ${MESES_CORTOS[m - 1]} ${a}`;
}

/** Marcas del eje de kg: pasos redondos que cubren los valores, de 3 a 5 marcas. */
export function marcasDePeso(min: number, max: number): number[] {
  const paso = [0.5, 1, 2, 5, 10, 20].find((p) => (max - min) / p <= 3) ?? 20;
  const desde = Math.floor(min / paso) * paso;
  let hasta = Math.ceil(max / paso) * paso;
  if (hasta === desde) hasta += paso;
  const marcas: number[] = [];
  for (let v = desde; v <= hasta + 1e-9; v += paso) marcas.push(Math.round(v * 10) / 10);
  return marcas;
}
const RANGOS = [
  { meses: 3, etiqueta: '3 meses' },
  { meses: 6, etiqueta: '6 meses' },
  { meses: 0, etiqueta: 'Todo' }
];

/** «Mi progreso» (US-53, US-54): racha, meta semanal, registro de entrenamientos e historial del Cliente. */
@Component({
  selector: 'app-progreso',
  imports: [FormsModule, DatePipe, DecimalPipe],
  styles: `
    /* La primera tarjeta es oscura: el texto de ayuda usa el tono suave del menú para mantener el contraste. */
    .nf-indicadores > .nf-indicador:first-child .nf-ayuda {
      color: var(--lateral-suave);
    }
    .grafica {
      width: 100%;
      max-width: 720px;
      height: auto;
    }
    .grafica polyline {
      fill: none;
      stroke: var(--texto);
      stroke-width: 2.5;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .grafica circle {
      fill: var(--acento);
      stroke: var(--texto);
      stroke-width: 1.5;
    }
    .grafica .guia {
      stroke: var(--borde);
    }
    .grafica .eje {
      stroke: var(--texto-suave);
      stroke-width: 1;
    }
    .grafica text {
      fill: var(--texto-suave);
      font-size: 12px;
    }
    .plegable > summary {
      display: flex;
      align-items: center;
      min-height: 44px;
      font-family: var(--fuente-titulo);
      font-size: 1.125rem;
      font-weight: 700;
      cursor: pointer;
    }
    .plegable[open] > summary {
      margin-bottom: var(--espacio-2);
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Mi progreso</h1>
      </div>

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }

      @if (progreso(); as p) {
        <div class="nf-indicadores">
          <div class="nf-indicador">
            <span class="nf-indicador-valor" data-testid="racha">{{ p.streak }}</span>
            <span class="nf-indicador-nombre">{{ p.streak === 1 ? 'día de racha' : 'días de racha' }}</span>
            <span class="nf-ayuda">
              {{ p.streak === 0 ? 'Entrena hoy para empezar una racha.' : 'Sigue así: entrena hoy o mañana para mantenerla.' }}
            </span>
          </div>
          <div class="nf-indicador">
            <span class="nf-indicador-valor" data-testid="semana">
              {{ p.weeklyGoal && p.weekCount >= p.weeklyGoal ? 'Meta cumplida' : p.weekCount + (p.weeklyGoal ? ' / ' + p.weeklyGoal : '') }}
            </span>
            <span class="nf-indicador-nombre">
              {{ p.weeklyGoal && p.weekCount >= p.weeklyGoal ? p.weekCount + ' entrenamientos esta semana' : 'entrenamientos esta semana' }}
            </span>
            <span class="nf-ayuda">
              Del {{ p.weekStart | date: 'dd/MM' }} al {{ p.weekEnd | date: 'dd/MM' }}
            </span>
            @if (p.weeklyGoal) {
              <progress [value]="avance()" max="100" [attr.aria-label]="'Avance de la meta semanal'"></progress>
            }
          </div>
          <div class="nf-indicador">
            <span class="nf-indicador-valor">{{ p.totalWorkouts }}</span>
            <span class="nf-indicador-nombre">días entrenados en total</span>
          </div>
        </div>

        <p class="nf-ayuda" data-testid="explicacion-racha">
          La racha cuenta los días seguidos en los que guardaste un entrenamiento. El calendario de Inicio es distinto: marca los días
          en que registraste tu entrada al gimnasio.
        </p>

        <div class="nf-tarjeta">
          <h2>Mi meta semanal</h2>
          <p class="nf-ayuda">¿Cuántos días a la semana quieres entrenar?</p>
          <div class="nf-acciones" role="group" aria-label="Meta semanal">
            @for (n of metas; track n) {
              <button type="button" [class]="p.weeklyGoal === n ? 'nf-boton' : 'nf-boton-sec'"
                [attr.aria-pressed]="p.weeklyGoal === n" (click)="fijarMeta(n)">{{ n }}</button>
            }
            @if (p.weeklyGoal) {
              <button type="button" class="nf-boton-sec" (click)="fijarMeta(null)">Quitar meta</button>
            }
          </div>
        </div>
      }

      <section class="nf-tarjeta" aria-labelledby="t-peso">
        <div class="nf-cabecera">
          <h2 id="t-peso">Peso corporal</h2>
          <div class="nf-acciones" role="group" aria-label="Rango del gráfico">
            @for (r of rangos; track r.meses) {
              <button type="button" [class]="rango() === r.meses ? 'nf-boton' : 'nf-boton-sec'"
                [attr.aria-pressed]="rango() === r.meses" (click)="rango.set(r.meses)">{{ r.etiqueta }}</button>
            }
          </div>
        </div>
        @if (errorPeso()) {
          <p class="nf-alerta" role="alert">{{ errorPeso() }}</p>
        }
        @if (ultimoPeso(); as u) {
          <p class="nf-indicador-valor" data-testid="peso-actual">{{ u.weightKg | number: '1.0-1' }} <small>kg</small></p>
          <p class="nf-ayuda">Peso actual, registrado el {{ fechaDe(u.measuredOn) }}.</p>
          @if (cambioEnRango(); as c) {
            <p data-testid="peso-cambio">
              Cambio en este periodo:
              <strong>{{ c.cambio > 0 ? '+' : '' }}{{ c.cambio | number: '1.0-1' }} kg</strong>
              (de {{ c.inicio.weightKg | number: '1.0-1' }} kg el {{ fechaDe(c.inicio.measuredOn) }} a
              {{ c.fin.weightKg | number: '1.0-1' }} kg el {{ fechaDe(c.fin.measuredOn) }}).
            </p>
          }
        } @else if (!cargandoPeso()) {
          <p class="nf-vacio">Aún no has registrado tu peso. Guarda el primero aquí abajo.</p>
        }
        @if (grafica(); as g) {
          <svg class="grafica" [attr.viewBox]="'0 0 ' + ancho + ' ' + alto" role="img"
            [attr.aria-label]="'Evolución del peso: de ' + g.primero.etiqueta + ' a ' + g.ultimo.etiqueta">
            @for (m of g.marcas; track m.kg) {
              <line class="guia" [attr.x1]="izq" [attr.x2]="ancho - der" [attr.y1]="m.y" [attr.y2]="m.y" />
              <text class="eje-y" [attr.x]="izq - 8" [attr.y]="m.y + 4" text-anchor="end">{{ m.kg | number: '1.0-1' }}</text>
            }
            <line class="eje" [attr.x1]="izq" [attr.x2]="izq" [attr.y1]="arriba" [attr.y2]="alto - abajo" />
            <line class="eje" [attr.x1]="izq" [attr.x2]="ancho - der" [attr.y1]="alto - abajo" [attr.y2]="alto - abajo" />
            <text class="titulo-eje" x="4" [attr.y]="arriba - 8">kg</text>
            <polyline [attr.points]="g.linea" />
            @for (p of g.puntos; track p.x) {
              <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4.5"><title>{{ p.etiqueta }}</title></circle>
            }
            <text class="eje-x" [attr.x]="g.primero.x" [attr.y]="alto - abajo + 20" text-anchor="start">{{ g.primero.fecha }}</text>
            <text class="eje-x" [attr.x]="g.ultimo.x" [attr.y]="alto - abajo + 20" text-anchor="end">{{ g.ultimo.fecha }}</text>
          </svg>
        } @else if (ultimoPeso()) {
          <p class="nf-ayuda">
            {{ pesos().length >= 2 ? 'Hay menos de dos registros en este periodo: elige «6 meses» o «Todo».' : 'Con dos registros o más se dibuja tu evolución.' }}
          </p>
        }
        <form (ngSubmit)="guardarPeso()" novalidate>
          <div class="nf-rejilla">
            <label>
              Peso (kg)
              <input name="peso" type="number" step="0.1" min="20" max="500" [(ngModel)]="pesoNuevo" />
            </label>
            <label>
              Fecha (hoy por defecto)
              <input name="fechaPeso" type="date" [max]="progreso()?.today ?? ''" [(ngModel)]="fechaPeso" />
            </label>
          </div>
          @if (errorPesoFormulario()) {
            <p class="nf-error-campo" role="alert">{{ errorPesoFormulario() }}</p>
          }
          @if (exitoPeso()) {
            <p class="nf-ayuda" role="status">{{ exitoPeso() }}</p>
          }
          <p class="nf-ayuda">Si ya registraste un peso ese día, el nuevo lo reemplaza.</p>
          <div class="nf-acciones">
            <button type="submit" class="nf-boton" [disabled]="guardandoPeso()">Guardar peso</button>
          </div>
        </form>
      </section>

      <details class="nf-tarjeta plegable" data-testid="sin-la-app">
      <summary>¿Entrenaste sin la app?</summary>
      <form (ngSubmit)="registrar()" novalidate>
        <p class="nf-ayuda">Márcalo aquí para que cuente en tu racha. Para entrenar con cronómetro, empieza una rutina desde Inicio.</p>
        @if (rutinas().length === 0) {
          <p class="nf-ayuda">Cuando tu entrenador te asigne una rutina podrás registrar tus entrenamientos aquí.</p>
        } @else {
          <div class="nf-rejilla">
            <label>
              Rutina
              <select name="rutina" [ngModel]="rutinaElegida()" (ngModelChange)="elegirRutina($event)">
                <option [ngValue]="null">Selecciona…</option>
                @for (r of rutinas(); track r.id) {
                  <option [ngValue]="r.id">{{ r.name }}</option>
                }
              </select>
            </label>
            <label>
              Fecha
              <input name="fecha" type="date" [max]="progreso()?.today ?? ''" [(ngModel)]="fecha" />
            </label>
          </div>
          @if (detalle(); as d) {
            <ul class="nf-checklist">
              @for (e of d.exercises; track e.id) {
                <li>
                  <label class="nf-casilla">
                    <input type="checkbox" [name]="'ej' + e.id" [checked]="marcados().has(e.id)"
                      (change)="marcar(e.id, $any($event.target).checked)" />
                    <img [src]="imagen(e)" [alt]="''" loading="lazy" (error)="respaldo($event, e)" />
                    <span>
                      <strong>{{ e.exerciseName }}</strong>
                      <span class="nf-ayuda">{{ e.series }} × {{ e.repetitions }} · descanso {{ e.restSeconds }} s</span>
                    </span>
                  </label>
                </li>
              }
            </ul>
            <div class="nf-acciones">
              <button type="button" class="nf-boton-sec" (click)="marcarTodos()">Marcar todos</button>
            </div>
          }
          @if (errorFormulario()) {
            <p class="nf-error-campo" role="alert">{{ errorFormulario() }}</p>
          }
          @if (exito()) {
            <p class="nf-ayuda" role="status">{{ exito() }}</p>
          }
          <div class="nf-acciones">
            <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar entrenamiento</button>
          </div>
        }
      </form>
      </details>

      <div class="nf-tarjeta">
        <h2>Historial</h2>
        @if (historial().length === 0) {
          <p class="nf-vacio">Todavía no has registrado entrenamientos.</p>
        } @else {
          <table class="nf-tabla">
            <thead>
              <tr><th>Fecha</th><th>Rutina</th><th>Ejercicios</th></tr>
            </thead>
            <tbody>
              @for (h of historial(); track h.id) {
                <tr>
                  <td>{{ h.performedOn | date: 'dd/MM/yyyy' }}</td>
                  <td>{{ h.routineName }}</td>
                  <td>{{ h.completedCount }} de {{ h.totalCount }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </section>
  `
})
export class ProgresoComponent implements OnInit {
  private readonly api = inject(EntrenamientosService);
  private readonly rutinasApi = inject(RutinasService);

  protected readonly metas = METAS;
  protected readonly progreso = signal<Progreso | null>(null);
  protected readonly rutinas = signal<ResumenRutina[]>([]);
  protected readonly detalle = signal<Rutina | null>(null);
  protected readonly historial = signal<ResumenEntrenamiento[]>([]);
  protected readonly rutinaElegida = signal<number | null>(null);
  protected readonly marcados = signal<Set<number>>(new Set());
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorFormulario = signal<string | null>(null);
  protected readonly exito = signal<string | null>(null);
  protected readonly avance = computed(() => {
    const p = this.progreso();
    return p?.weeklyGoal ? Math.min(100, Math.round((p.weekCount / p.weeklyGoal) * 100)) : 0;
  });

  protected readonly rangos = RANGOS;
  protected readonly ancho = ANCHO;
  protected readonly alto = ALTO;
  protected readonly izq = IZQ;
  protected readonly der = DER;
  protected readonly arriba = ARRIBA;
  protected readonly abajo = ABAJO;
  protected readonly fechaDe = fechaCorta;
  protected readonly pesos = signal<RegistroPeso[]>([]);
  protected readonly rango = signal(3);
  protected readonly cargandoPeso = signal(true);
  protected readonly guardandoPeso = signal(false);
  protected readonly errorPeso = signal<string | null>(null);
  protected readonly errorPesoFormulario = signal<string | null>(null);
  protected readonly exitoPeso = signal<string | null>(null);
  protected readonly ultimoPeso = computed(() => this.pesos().at(-1) ?? null);
  /** Registros dentro del rango elegido, contado hacia atrás desde hoy (0 = todo). */
  private readonly enRango = computed(() => {
    const meses = this.rango();
    const r = this.pesos();
    if (meses === 0) return r;
    const hoy = this.progreso()?.today ?? new Date().toISOString().slice(0, 10);
    const [a, m, d] = hoy.split('-').map(Number);
    const desde = new Date(Date.UTC(a, m - 1 - meses, d)).toISOString().slice(0, 10);
    return r.filter((x) => x.measuredOn >= desde);
  });
  /** Cambio entre el primer y el último registro del periodo elegido (con «Todo», desde el primer registro). */
  protected readonly cambioEnRango = computed(() => {
    const r = this.enRango();
    if (r.length < 2) return null;
    const inicio = r[0];
    const fin = r[r.length - 1];
    return { inicio, fin, cambio: Math.round((fin.weightKg - inicio.weightKg) * 10) / 10 };
  });
  protected readonly grafica = computed(() => {
    const r = this.enRango();
    if (r.length < 2) return null;
    const kg = r.map((x) => x.weightKg);
    const marcas = marcasDePeso(Math.min(...kg), Math.max(...kg));
    const bajo = marcas[0];
    const alto = marcas[marcas.length - 1];
    const yDe = (v: number) => Math.round(ALTO - ABAJO - ((v - bajo) / (alto - bajo)) * (ALTO - ABAJO - ARRIBA));
    const dia = (f: string) => new Date(f + 'T00:00:00Z').getTime();
    const t0 = dia(r[0].measuredOn);
    const span = dia(r[r.length - 1].measuredOn) - t0 || 1;
    const xDe = (f: string) => Math.round(IZQ + ((dia(f) - t0) / span) * (ANCHO - IZQ - DER));
    const puntos = r.map((x) => ({
      x: xDe(x.measuredOn),
      y: yDe(x.weightKg),
      etiqueta: `${fechaCorta(x.measuredOn)}: ${x.weightKg} kg`
    }));
    const extremo = (x: RegistroPeso) => ({ x: xDe(x.measuredOn), fecha: fechaCorta(x.measuredOn), etiqueta: `${x.weightKg} kg el ${fechaCorta(x.measuredOn)}` });
    return {
      marcas: marcas.map((kgMarca) => ({ kg: kgMarca, y: yDe(kgMarca) })),
      puntos,
      primero: extremo(r[0]),
      ultimo: extremo(r[r.length - 1]),
      linea: puntos.map((p) => `${p.x},${p.y}`).join(' ')
    };
  });

  protected pesoNuevo: number | null = null;
  protected fechaPeso = '';
  protected fecha = '';
  protected imagen = imagenEjercicio;

  /** Si la foto no carga, muestra la ilustración (NEX-162). */
  protected respaldo(evento: Event, e: { muscleGroup: string | null }) {
    usarRespaldo(evento, ilustracionEjercicio(e));
  }

  ngOnInit() {
    this.cargarProgreso();
    this.cargarHistorial();
    this.cargarPesos();
    this.rutinasApi.listar({ active: true }).subscribe({
      next: (r) => this.rutinas.set(r),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  protected fijarMeta(meta: number | null) {
    this.error.set(null);
    this.api.fijarMeta(meta).subscribe({
      next: (p) => this.progreso.set(p),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  protected elegirRutina(id: number | null) {
    this.rutinaElegida.set(id);
    this.marcados.set(new Set());
    this.detalle.set(null);
    this.exito.set(null);
    if (id === null) return;
    this.rutinasApi.detalle(id).subscribe({
      next: (d) => this.detalle.set(d),
      error: (e: HttpErrorResponse) => this.errorFormulario.set(errorDeApi(e).mensaje)
    });
  }

  protected marcar(id: number, marcado: boolean) {
    const nuevo = new Set(this.marcados());
    if (marcado) nuevo.add(id);
    else nuevo.delete(id);
    this.marcados.set(nuevo);
  }

  protected marcarTodos() {
    this.marcados.set(new Set((this.detalle()?.exercises ?? []).map((e) => e.id)));
  }

  protected registrar() {
    this.errorFormulario.set(null);
    this.exito.set(null);
    const rutina = this.rutinaElegida();
    if (rutina === null) {
      this.errorFormulario.set('Selecciona la rutina.');
      return;
    }
    if (this.marcados().size === 0) {
      this.errorFormulario.set('Marca al menos un ejercicio completado.');
      return;
    }
    const hoy = this.progreso()?.today;
    if (this.fecha && hoy && this.fecha > hoy) {
      this.errorFormulario.set('No puedes registrar un entrenamiento en una fecha futura.');
      return;
    }
    this.guardando.set(true);
    this.api.registrar(rutina, [...this.marcados()], this.fecha || undefined).subscribe({
      next: () => {
        this.guardando.set(false);
        this.exito.set('¡Entrenamiento registrado!');
        this.marcados.set(new Set());
        this.fecha = '';
        this.cargarProgreso();
        this.cargarHistorial();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.errorFormulario.set(errorDeApi(e).mensaje);
      }
    });
  }

  protected guardarPeso() {
    this.errorPesoFormulario.set(null);
    this.exitoPeso.set(null);
    if (this.pesoNuevo === null || this.pesoNuevo < 20 || this.pesoNuevo > 500) {
      this.errorPesoFormulario.set('El peso va de 20 a 500 kg.');
      return;
    }
    this.guardandoPeso.set(true);
    this.api.guardarPeso(this.pesoNuevo, this.fechaPeso || undefined).subscribe({
      next: () => {
        this.guardandoPeso.set(false);
        this.exitoPeso.set('Peso guardado.');
        this.pesoNuevo = null;
        this.fechaPeso = '';
        this.cargarPesos();
      },
      error: (e: HttpErrorResponse) => {
        this.guardandoPeso.set(false);
        this.errorPesoFormulario.set(errorDeApi(e).mensaje);
      }
    });
  }

  private cargarPesos() {
    this.api.pesos().subscribe({
      next: (r) => {
        this.pesos.set(r);
        this.cargandoPeso.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorPeso.set(errorDeApi(e).mensaje);
        this.cargandoPeso.set(false);
      }
    });
  }

  private cargarProgreso() {
    this.api.progreso().subscribe({
      next: (p) => this.progreso.set(p),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  private cargarHistorial() {
    this.api.historial().subscribe({
      next: (h) => this.historial.set(h),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }
}
