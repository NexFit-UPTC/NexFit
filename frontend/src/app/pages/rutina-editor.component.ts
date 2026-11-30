import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Asignacion, AsignacionesService } from '../core/asignaciones.service';
import { Ejercicio, EjerciciosService } from '../core/ejercicios.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ilustracionEjercicio, imagenEjercicio, usarRespaldo } from '../core/imagenes';
import { CategoriaRutina, DatosRutina, ETIQUETA_CATEGORIA, ETIQUETA_NIVEL, NivelRutina, RutinasService } from '../core/rutinas.service';

interface Fila {
  exerciseId: number;
  name: string;
  muscleGroup: string | null;
  imageUrl: string | null;
  series: number | null;
  repetitions: number | null;
  restSeconds: number | null;
}

interface Formulario {
  clientMemberId: number | null;
  name: string;
  category: '' | CategoriaRutina;
  level: '' | NivelRutina;
  estimatedMinutes: number | null;
  estimatedKcal: number | null;
}

const CAMPOS = ['clientMemberId', 'name', 'category', 'level', 'estimatedMinutes', 'estimatedKcal'];

/**
 * Crear y editar rutina (mockup 15, US-42 y US-43): datos de la rutina, ejercicios en orden con series, repeticiones
 * y descanso, y biblioteca del catálogo con alta de ejercicios propios. Sin peso en kg ni video (fase 2).
 */
@Component({
  selector: 'app-rutina-editor',
  imports: [FormsModule, RouterLink],
  styles: `
    .volver {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      color: var(--texto);
    }
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 5fr) minmax(300px, 3fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .columna {
      display: grid;
      gap: var(--espacio-3);
      min-width: 0;
    }
    .encabezado h2 {
      margin: 0;
    }
    .encabezado p {
      margin: var(--espacio-1) 0 0;
    }
    .campos {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--espacio-3);
      margin-top: var(--espacio-3);
    }
    .campos .ancho {
      grid-column: 1 / -1;
    }
    .campos label,
    .nuevo-ejercicio label {
      display: grid;
      gap: var(--espacio-1);
      font-weight: 600;
      font-size: 0.875rem;
    }
    .campos input,
    .campos select,
    .nuevo-ejercicio input,
    .nuevo-ejercicio textarea,
    .buscador input,
    .fila input {
      width: 100%;
      min-height: 44px;
      padding: 0 var(--espacio-12);
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .nuevo-ejercicio textarea {
      padding: var(--espacio-2) var(--espacio-12);
      min-height: 72px;
    }
    .campos input:focus-visible,
    .campos select:focus-visible,
    .nuevo-ejercicio input:focus-visible,
    .nuevo-ejercicio textarea:focus-visible,
    .buscador input:focus-visible,
    .fila input:focus-visible {
      outline: 2px solid var(--texto);
      outline-offset: 2px;
    }
    .campos .nf-error-campo,
    .nuevo-ejercicio .nf-error-campo {
      margin: 0;
    }
    .filas {
      display: grid;
      gap: var(--espacio-12);
      margin: var(--espacio-3) 0 0;
      padding: 0;
      list-style: none;
    }
    .fila {
      display: grid;
      grid-template-columns: 32px 48px minmax(110px, 1fr) 60px 60px 84px auto;
      gap: var(--espacio-2);
      align-items: center;
      padding: var(--espacio-12);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .fila .orden {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 50%;
    }
    .fila img {
      width: 48px;
      height: 48px;
      object-fit: cover;
      border-radius: 8px;
      background: color-mix(in srgb, var(--texto) 6%, var(--superficie));
    }
    .fila label {
      white-space: nowrap;
    }
    .fila .acciones-fila {
      display: flex;
      gap: var(--espacio-1);
    }
    .fila .nombre strong,
    .fila .nombre span {
      display: block;
    }
    .fila label {
      display: grid;
      gap: 2px;
      font-size: 0.75rem;
      color: var(--texto-suave);
    }
    .fila input {
      padding: 0 var(--espacio-2);
    }
    .fila-error {
      grid-column: 1 / -1;
      margin: 0;
    }
    .mini {
      min-width: 44px;
      min-height: 44px;
      padding: 0 var(--espacio-2);
    }
    .biblioteca {
      max-height: 640px;
      overflow-y: auto;
      padding-right: var(--espacio-1);
      display: grid;
      gap: var(--espacio-2);
      margin: var(--espacio-3) 0 0;
      padding: 0;
      list-style: none;
    }
    .biblioteca li {
      display: grid;
      grid-template-columns: 48px minmax(0, 1fr) auto;
      gap: var(--espacio-12);
      align-items: center;
    }
    .biblioteca img {
      width: 48px;
      height: 48px;
      object-fit: cover;
      border-radius: 8px;
      background: color-mix(in srgb, var(--texto) 6%, var(--superficie));
    }
    .biblioteca strong,
    .biblioteca span {
      display: block;
    }
    .buscador {
      display: grid;
      gap: var(--espacio-1);
      margin-top: var(--espacio-3);
      font-size: 0.875rem;
      font-weight: 600;
    }
    .nuevo-ejercicio {
      display: grid;
      gap: var(--espacio-12);
      margin-top: var(--espacio-3);
      padding-top: var(--espacio-3);
      border-top: 1px solid var(--borde);
    }
    .pie {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
    }
    @media (max-width: 1100px) {
      .cuerpo {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 720px) {
      .campos {
        grid-template-columns: minmax(0, 1fr);
      }
      .fila {
        grid-template-columns: 32px 48px minmax(0, 1fr);
      }
      .fila .acciones-fila,
      .fila label {
        grid-column: 1 / -1;
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <a class="volver" routerLink="/rutinas">← Rutinas</a>
      <div class="nf-cabecera">
        <h1>{{ editandoId() === null ? 'Crear rutina' : 'Editar rutina' }}</h1>
        <button type="submit" form="form-rutina" class="nf-boton" [disabled]="guardando() || cargando()">
          {{ guardando() ? 'Guardando…' : 'Guardar rutina' }}
        </button>
      </div>
      @if (errorCarga()) {
        <p class="nf-alerta" role="alert">{{ errorCarga() }}</p>
      }
      @if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando…</p>
      } @else {
        <div class="cuerpo">
          <form id="form-rutina" class="columna" (ngSubmit)="guardar()" novalidate>
            <section class="nf-tarjeta" aria-labelledby="datos-rutina">
              <div class="encabezado"><h2 id="datos-rutina">Datos de la rutina</h2></div>
              <div class="campos">
                <label class="ancho">
                  Nombre de la rutina
                  <input name="nombre" maxlength="150" [(ngModel)]="f.name" [attr.aria-invalid]="!!errores()['name']" />
                  @if (errores()['name']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['name'] }}</span>
                  }
                </label>
                <label>
                  Alumno
                  <select name="alumno" [(ngModel)]="f.clientMemberId" [disabled]="editandoId() !== null" [attr.aria-invalid]="!!errores()['clientMemberId']">
                    <option [ngValue]="null">Selecciona…</option>
                    @for (a of alumnos(); track a.clientMemberId) {
                      <option [ngValue]="a.clientMemberId">{{ a.clientName }}</option>
                    }
                  </select>
                  @if (errores()['clientMemberId']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['clientMemberId'] }}</span>
                  }
                </label>
                <label>
                  Categoría
                  <select name="categoria" [(ngModel)]="f.category">
                    <option value="">Sin categoría</option>
                    @for (c of categorias; track c.valor) {
                      <option [value]="c.valor">{{ c.etiqueta }}</option>
                    }
                  </select>
                  @if (errores()['category']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['category'] }}</span>
                  }
                </label>
                <label>
                  Nivel
                  <select name="nivel" [(ngModel)]="f.level">
                    <option value="">Sin nivel</option>
                    @for (n of niveles; track n.valor) {
                      <option [value]="n.valor">{{ n.etiqueta }}</option>
                    }
                  </select>
                  @if (errores()['level']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['level'] }}</span>
                  }
                </label>
                <label>
                  Minutos estimados
                  <input name="minutos" type="number" min="1" max="1440" [(ngModel)]="f.estimatedMinutes" />
                  @if (errores()['estimatedMinutes']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['estimatedMinutes'] }}</span>
                  }
                </label>
                <label>
                  Kcal estimadas
                  <input name="kcal" type="number" min="1" max="20000" [(ngModel)]="f.estimatedKcal" />
                  @if (errores()['estimatedKcal']) {
                    <span class="nf-error-campo" role="alert">{{ errores()['estimatedKcal'] }}</span>
                  }
                </label>
              </div>
            </section>

            <section class="nf-tarjeta" aria-labelledby="ejercicios-rutina">
              <div class="encabezado">
                <h2 id="ejercicios-rutina">Ejercicios</h2>
                <p class="nf-ayuda">{{ filas().length }} {{ filas().length === 1 ? 'ejercicio' : 'ejercicios' }}, en este orden</p>
              </div>
              @if (filas().length === 0) {
                <p class="nf-vacio">Agrega ejercicios desde la biblioteca.</p>
              } @else {
                <ol class="filas">
                  @for (fila of filas(); track fila.exerciseId; let i = $index) {
                    <li class="fila">
                      <span class="orden" aria-hidden="true">{{ i + 1 }}</span>
                      <img [src]="imagen(fila)" alt="" (error)="respaldo($event, fila)" />
                      <span class="nombre">
                        <strong>{{ fila.name }}</strong>
                        <span class="nf-ayuda">{{ fila.muscleGroup || 'Sin grupo muscular' }}</span>
                      </span>
                      <label>Series
                        <input type="number" min="1" max="50" [name]="'series' + i" [(ngModel)]="fila.series" [attr.aria-label]="'Series de ' + fila.name" />
                      </label>
                      <label>Reps
                        <input type="number" min="1" max="999" [name]="'reps' + i" [(ngModel)]="fila.repetitions" [attr.aria-label]="'Repeticiones de ' + fila.name" />
                      </label>
                      <label>Descanso (s)
                        <input type="number" min="0" max="3600" [name]="'descanso' + i" [(ngModel)]="fila.restSeconds" [attr.aria-label]="'Descanso en segundos de ' + fila.name" />
                      </label>
                      <span class="acciones-fila">
                        <button type="button" class="nf-boton-sec mini" [disabled]="i === 0" (click)="mover(i, -1)" [attr.aria-label]="'Subir ' + fila.name">↑</button>
                        <button type="button" class="nf-boton-sec mini" [disabled]="i === filas().length - 1" (click)="mover(i, 1)" [attr.aria-label]="'Bajar ' + fila.name">↓</button>
                        <button type="button" class="nf-boton-sec mini" (click)="quitar(i)" [attr.aria-label]="'Quitar ' + fila.name">✕</button>
                      </span>
                      @if (erroresFila()[i]) {
                        <p class="nf-error-campo fila-error" role="alert">{{ erroresFila()[i] }}</p>
                      }
                    </li>
                  }
                </ol>
              }
              @if (errores()['exercises'] || errorGeneral()) {
                <p class="nf-error-campo" role="alert">{{ errores()['exercises'] || errorGeneral() }}</p>
              }
            </section>
            <div class="pie">
              <button type="submit" class="nf-boton" [disabled]="guardando()">{{ guardando() ? 'Guardando…' : 'Guardar rutina' }}</button>
              <a class="nf-boton-sec" routerLink="/rutinas">Cancelar</a>
            </div>
          </form>

          <aside class="nf-tarjeta" aria-labelledby="biblioteca">
            <div class="encabezado">
              <h2 id="biblioteca">Biblioteca de ejercicios</h2>
              <p class="nf-ayuda">De NexFit y del gimnasio</p>
            </div>
            <label class="buscador">
              Buscar ejercicio
              <input type="search" placeholder="Nombre del ejercicio" [ngModel]="busqueda()" (ngModelChange)="buscar($event)" />
            </label>
            @if (errorBiblioteca()) {
              <p class="nf-alerta" role="alert">{{ errorBiblioteca() }}</p>
            }
            @if (cargandoBiblioteca()) {
              <p class="nf-ayuda" role="status">Buscando…</p>
            } @else if (disponibles().length === 0) {
              <p class="nf-ayuda">{{ busqueda().trim() ? 'Ningún ejercicio coincide con la búsqueda.' : 'No quedan ejercicios por agregar.' }}</p>
            } @else {
              <ul class="biblioteca">
                @for (e of disponibles(); track e.id) {
                  <li>
                    <img [src]="imagen(e)" alt="" loading="lazy" (error)="respaldo($event, e)" />
                    <span>
                      <strong>{{ e.name }}</strong>
                      <span class="nf-ayuda">{{ e.muscleGroup || 'Sin grupo' }} · {{ e.scope === 'own' ? 'Del gimnasio' : 'NexFit' }}</span>
                    </span>
                    <button type="button" class="nf-boton-sec mini" (click)="agregar(e)" [attr.aria-label]="'Agregar ' + e.name">+</button>
                  </li>
                }
              </ul>
            }
            @if (!creando()) {
              <p>
                <button type="button" class="nf-boton-sec" (click)="creando.set(true)">Crear ejercicio del gimnasio</button>
              </p>
            } @else {
              <div class="nuevo-ejercicio">
                <label>
                  Nombre del ejercicio
                  <input name="nuevo-nombre" maxlength="150" [(ngModel)]="nuevo.name" [attr.aria-invalid]="!!erroresNuevo()['name']" />
                  @if (erroresNuevo()['name']) {
                    <span class="nf-error-campo" role="alert">{{ erroresNuevo()['name'] }}</span>
                  }
                </label>
                <label>
                  Grupo muscular
                  <input name="nuevo-grupo" maxlength="80" [(ngModel)]="nuevo.muscleGroup" />
                  @if (erroresNuevo()['muscleGroup']) {
                    <span class="nf-error-campo" role="alert">{{ erroresNuevo()['muscleGroup'] }}</span>
                  }
                </label>
                <label>
                  Descripción
                  <textarea name="nuevo-descripcion" [(ngModel)]="nuevo.description"></textarea>
                  @if (erroresNuevo()['description']) {
                    <span class="nf-error-campo" role="alert">{{ erroresNuevo()['description'] }}</span>
                  }
                </label>
                @if (errorNuevo()) {
                  <p class="nf-error-campo" role="alert">{{ errorNuevo() }}</p>
                }
                <div class="pie">
                  <button type="button" class="nf-boton" [disabled]="guardandoNuevo()" (click)="crearEjercicio()">
                    {{ guardandoNuevo() ? 'Creando…' : 'Crear y agregar' }}
                  </button>
                  <button type="button" class="nf-boton-sec" (click)="cancelarNuevo()">Cancelar</button>
                </div>
              </div>
            }
          </aside>
        </div>
      }
    </section>
  `
})
export class RutinaEditorComponent implements OnInit, OnDestroy {
  private readonly rutinasApi = inject(RutinasService);
  private readonly ejerciciosApi = inject(EjerciciosService);
  private readonly asignacionesApi = inject(AsignacionesService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly categorias = (Object.keys(ETIQUETA_CATEGORIA) as CategoriaRutina[]).map((valor) => ({ valor, etiqueta: ETIQUETA_CATEGORIA[valor] }));
  protected readonly niveles = (Object.keys(ETIQUETA_NIVEL) as NivelRutina[]).map((valor) => ({ valor, etiqueta: ETIQUETA_NIVEL[valor] }));
  protected readonly imagen = imagenEjercicio;

  /** Si la foto no carga, muestra la ilustración (NEX-162). */
  protected respaldo(evento: Event, e: { muscleGroup: string | null }) {
    usarRespaldo(evento, ilustracionEjercicio(e));
  }

  protected readonly editandoId = signal<number | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly alumnos = signal<Asignacion[]>([]);
  protected f: Formulario = { clientMemberId: null, name: '', category: '', level: '', estimatedMinutes: null, estimatedKcal: null };
  protected readonly filas = signal<Fila[]>([]);

  protected readonly errores = signal<Record<string, string>>({});
  protected readonly erroresFila = signal<Record<number, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);

  protected readonly biblioteca = signal<Ejercicio[]>([]);
  protected readonly busqueda = signal('');
  protected readonly cargandoBiblioteca = signal(false);
  protected readonly errorBiblioteca = signal<string | null>(null);
  protected readonly disponibles = computed(() => {
    const usados = new Set(this.filas().map((x) => x.exerciseId));
    return this.biblioteca().filter((e) => !usados.has(e.id));
  });

  protected readonly creando = signal(false);
  protected nuevo = { name: '', muscleGroup: '', description: '' };
  protected readonly erroresNuevo = signal<Record<string, string>>({});
  protected readonly errorNuevo = signal<string | null>(null);
  protected readonly guardandoNuevo = signal(false);

  private espera: ReturnType<typeof setTimeout> | undefined;

  ngOnInit() {
    const id = this.ruta.snapshot.paramMap.get('id');
    this.editandoId.set(id ? Number(id) : null);
    this.cargarBiblioteca();
    this.asignacionesApi.listar({ active: true }).subscribe({
      next: (a) => {
        this.alumnos.set(a);
        const previo = Number(this.ruta.snapshot.queryParamMap.get('alumno'));
        if (!id && previo && a.some((x) => x.clientMemberId === previo)) this.f.clientMemberId = previo;
        if (!id) this.cargando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorCarga.set(errorDeApi(e).mensaje);
        this.cargando.set(false);
      }
    });
    if (id) {
      this.rutinasApi.detalle(Number(id)).subscribe({
        next: (r) => {
          this.f = {
            clientMemberId: r.clientMemberId,
            name: r.name,
            category: r.category ?? '',
            level: r.level ?? '',
            estimatedMinutes: r.estimatedMinutes,
            estimatedKcal: r.estimatedKcal
          };
          this.filas.set(
            [...r.exercises]
              .sort((a, b) => a.order - b.order)
              .map((e) => ({
                exerciseId: e.exerciseId,
                name: e.exerciseName,
                muscleGroup: e.muscleGroup,
                imageUrl: e.imageUrl,
                series: e.series,
                repetitions: e.repetitions,
                restSeconds: e.restSeconds
              }))
          );
          this.cargando.set(false);
        },
        error: (e: HttpErrorResponse) => {
          this.errorCarga.set(errorDeApi(e).mensaje);
          this.cargando.set(false);
        }
      });
    }
  }

  ngOnDestroy() {
    clearTimeout(this.espera);
  }

  protected buscar(texto: string) {
    this.busqueda.set(texto);
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.cargarBiblioteca(), 250);
  }

  private cargarBiblioteca() {
    this.cargandoBiblioteca.set(true);
    this.errorBiblioteca.set(null);
    this.ejerciciosApi.listar({ q: this.busqueda(), active: true }).subscribe({
      next: (l) => {
        this.biblioteca.set(l);
        this.cargandoBiblioteca.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorBiblioteca.set(errorDeApi(e).mensaje);
        this.cargandoBiblioteca.set(false);
      }
    });
  }

  protected agregar(e: Ejercicio) {
    this.filas.update((l) => [
      ...l,
      { exerciseId: e.id, name: e.name, muscleGroup: e.muscleGroup, imageUrl: e.imageUrl, series: 3, repetitions: 10, restSeconds: 60 }
    ]);
    this.errores.update((m) => ({ ...m, exercises: '' }));
  }

  protected quitar(i: number) {
    this.filas.update((l) => l.filter((_, k) => k !== i));
    this.erroresFila.set({});
  }

  protected mover(i: number, delta: -1 | 1) {
    this.filas.update((l) => {
      const j = i + delta;
      if (j < 0 || j >= l.length) return l;
      const copia = [...l];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
    this.erroresFila.set({});
  }

  protected cancelarNuevo() {
    this.creando.set(false);
    this.nuevo = { name: '', muscleGroup: '', description: '' };
    this.erroresNuevo.set({});
    this.errorNuevo.set(null);
  }

  protected crearEjercicio() {
    this.erroresNuevo.set({});
    this.errorNuevo.set(null);
    if (!this.nuevo.name.trim()) {
      this.erroresNuevo.set({ name: 'El nombre es obligatorio.' });
      return;
    }
    this.guardandoNuevo.set(true);
    this.ejerciciosApi
      .crear({
        name: this.nuevo.name.trim(),
        muscleGroup: this.nuevo.muscleGroup.trim() || null,
        description: this.nuevo.description.trim() || null,
        imageUrl: null
      })
      .subscribe({
        next: (e) => {
          this.guardandoNuevo.set(false);
          this.agregar(e);
          this.cancelarNuevo();
          this.cargarBiblioteca();
        },
        error: (e: HttpErrorResponse) => {
          this.guardandoNuevo.set(false);
          const { campo, mensaje } = errorDeApi(e);
          if (campo && ['name', 'muscleGroup', 'description'].includes(campo)) this.erroresNuevo.set({ [campo]: mensaje });
          else this.errorNuevo.set(mensaje);
        }
      });
  }

  private entero(v: number | null, min: number, max: number): boolean {
    return v !== null && Number.isInteger(v) && v >= min && v <= max;
  }

  protected guardar() {
    this.errores.set({});
    this.erroresFila.set({});
    this.errorGeneral.set(null);
    const errores: Record<string, string> = {};
    if (this.editandoId() === null && this.f.clientMemberId === null) errores['clientMemberId'] = 'Selecciona el alumno.';
    if (!this.f.name.trim()) errores['name'] = 'El nombre es obligatorio.';
    if (this.filas().length === 0) errores['exercises'] = 'Agrega al menos un ejercicio.';
    const porFila: Record<number, string> = {};
    this.filas().forEach((fila, i) => {
      if (!this.entero(fila.series, 1, 50)) porFila[i] = 'Las series van de 1 a 50.';
      else if (!this.entero(fila.repetitions, 1, 999)) porFila[i] = 'Las repeticiones van de 1 a 999.';
      else if (!this.entero(fila.restSeconds, 0, 3600)) porFila[i] = 'El descanso va de 0 a 3600 segundos.';
    });
    if (Object.keys(errores).length || Object.keys(porFila).length) {
      this.errores.set(errores);
      this.erroresFila.set(porFila);
      return;
    }
    const datos: DatosRutina = {
      name: this.f.name.trim(),
      category: this.f.category || null,
      level: this.f.level || null,
      estimatedMinutes: this.f.estimatedMinutes || null,
      estimatedKcal: this.f.estimatedKcal || null,
      exercises: this.filas().map((e, i) => ({
        exerciseId: e.exerciseId,
        order: i + 1,
        series: e.series as number,
        repetitions: e.repetitions as number,
        restSeconds: e.restSeconds as number
      }))
    };
    const id = this.editandoId();
    this.guardando.set(true);
    const peticion = id === null ? this.rutinasApi.crear(this.f.clientMemberId as number, datos) : this.rutinasApi.editar(id, datos);
    peticion.subscribe({
      next: (r) => {
        this.guardando.set(false);
        void this.router.navigate(['/mis-alumnos', r.clientMemberId]);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const { campo, mensaje } = errorDeApi(e);
        if (campo && CAMPOS.includes(campo)) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }
}
