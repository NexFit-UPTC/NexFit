import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AsignacionesService, Asignacion } from '../core/asignaciones.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ilustracionEjercicio, imagenEjercicio, usarRespaldo } from '../core/imagenes';
import {
  CategoriaRutina,
  ETIQUETA_CATEGORIA,
  ETIQUETA_NIVEL,
  NivelRutina,
  ResumenRutina,
  Rutina,
  RutinasService
} from '../core/rutinas.service';
import { SessionService } from '../core/session.service';

type EstadoFiltro = 'activas' | 'archivadas' | 'todas';

/** Rutinas (US-42 a US-44, US-52): el Entrenador las arma, edita y archiva; el Cliente consulta las suyas. */
@Component({
  selector: 'app-rutinas',
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>{{ esEntrenador() ? 'Rutinas de mis alumnos' : 'Mis rutinas' }}</h1>
        @if (esEntrenador()) {
          <a class="nf-boton" routerLink="/rutinas/nueva">Nueva rutina</a>
        }
      </div>

      <div class="nf-filtros">
        @if (esEntrenador()) {
          <label>
            Alumno
            <select name="filtroAlumno" [ngModel]="filtroAlumno()" (ngModelChange)="filtrar('alumno', $event)">
              <option [ngValue]="null">Todos</option>
              @for (a of alumnos(); track a.clientMemberId) {
                <option [ngValue]="a.clientMemberId">{{ a.clientName }}</option>
              }
            </select>
          </label>
        }
        @if (!esEntrenador()) {
          <div class="nf-acciones" role="group" aria-label="Estado de la rutina">
            @for (f of estadosCliente; track f.valor) {
              <button type="button" [class]="filtroEstado() === f.valor ? 'nf-boton' : 'nf-boton-sec'"
                      [attr.aria-pressed]="filtroEstado() === f.valor" (click)="filtrar('estado', f.valor)">{{ f.etiqueta }}</button>
            }
          </div>
          <div class="nf-acciones" role="group" aria-label="Categoría">
            <button type="button" [class]="filtroCategoria() === '' ? 'nf-boton' : 'nf-boton-sec'"
                    [attr.aria-pressed]="filtroCategoria() === ''" (click)="filtrar('categoria', '')">Todas</button>
            @for (c of categorias; track c.valor) {
              <button type="button" [class]="filtroCategoria() === c.valor ? 'nf-boton' : 'nf-boton-sec'"
                      [attr.aria-pressed]="filtroCategoria() === c.valor" (click)="filtrar('categoria', c.valor)">{{ c.etiqueta }}</button>
            }
          </div>
        } @else {
        <label>
          Categoría
          <select name="filtroCategoria" [ngModel]="filtroCategoria()" (ngModelChange)="filtrar('categoria', $event)">
            <option value="">Todas</option>
            @for (c of categorias; track c.valor) {
              <option [value]="c.valor">{{ c.etiqueta }}</option>
            }
          </select>
        </label>
        <label>
          Estado
          <select name="filtroEstado" [ngModel]="filtroEstado()" (ngModelChange)="filtrar('estado', $event)">
            <option value="activas">Activas</option>
            <option value="archivadas">Archivadas</option>
            <option value="todas">Todas</option>
          </select>
        </label>
        }
      </div>

      @if (error()) {
        <p class="nf-alerta" role="alert">{{ error() }}</p>
      }
      @if (archivoPendiente(); as r) {
        <div class="nf-alerta" role="alertdialog">
          <p>
            Archivar «{{ r.name }}» la deja de solo lectura: ya no se podrá modificar, aunque {{ r.clientName }}
            seguirá viéndola.
          </p>
          <div class="nf-acciones">
            <button type="button" class="nf-boton" (click)="confirmarArchivo()">Confirmar</button>
            <button type="button" class="nf-boton-sec" (click)="archivoPendiente.set(null)">Cancelar</button>
          </div>
        </div>
      }

      @if (cargando()) {
        <p class="nf-ayuda">Cargando…</p>
      } @else if (rutinas().length === 0) {
        <p class="nf-vacio">
          {{
            esEntrenador()
              ? 'No hay rutinas con esos filtros.'
              : filtroEstado() === 'archivadas'
                ? 'No tienes rutinas archivadas.'
                : 'Tu entrenador aún no te ha asignado rutinas.'
          }}
        </p>
        @if (!esEntrenador() && filtroEstado() !== 'archivadas') {
          <p class="nf-ayuda">
            Tu entrenador crea la rutina y te la asigna; aparecerá aquí apenas la tengas. Si aún no tienes entrenador,
            pídelo en recepción.
          </p>
        }
      } @else {
        <ul class="nf-rutinas">
          @for (r of rutinas(); track r.id) {
            <li class="nf-tarjeta">
              <h2>{{ r.name }}</h2>
              <p class="nf-ayuda">
                {{ esEntrenador() ? 'Alumno: ' + r.clientName : 'Entrenador: ' + r.trainerName }}
                · creada el {{ r.createdAt | date: 'dd/MM/yyyy' }}
              </p>
              <p>
                @if (r.category) {
                  <span class="nf-insignia">{{ etiquetaCategoria(r.category) }}</span>
                }
                @if (r.level) {
                  <span class="nf-insignia">{{ etiquetaNivel(r.level) }}</span>
                }
                <span class="nf-insignia" [class.ok]="r.active">{{ r.active ? 'Activa' : 'Archivada' }}</span>
              </p>
              <p class="nf-ayuda">
                {{ r.exerciseCount }} {{ r.exerciseCount === 1 ? 'ejercicio' : 'ejercicios' }}
                @if (r.estimatedMinutes) {
                  · ≈ {{ r.estimatedMinutes }} min
                }
                @if (r.estimatedKcal) {
                  · ≈ {{ r.estimatedKcal }} kcal
                }
              </p>
              <div class="nf-acciones">
                @if (!esEntrenador() && r.active) {
                  <a class="nf-boton" [routerLink]="['/rutinas', r.id, 'entrenar']">Empezar</a>
                }
                <button type="button" class="nf-boton-sec" (click)="alternarDetalle(r)">
                  {{ abierta()?.id === r.id ? 'Ocultar ejercicios' : 'Ver ejercicios' }}
                </button>
                @if (esEntrenador() && r.active) {
                  <a class="nf-boton-sec" [routerLink]="['/rutinas', r.id, 'editar']">Editar</a>
                  <button type="button" class="nf-boton-sec" (click)="archivoPendiente.set(r)">Archivar</button>
                }
              </div>
              @if (abierta(); as d) {
                @if (d.id === r.id) {
                  <ol class="nf-ejercicios-rutina">
                    @for (e of d.exercises; track e.id) {
                      <li>
                        <img [src]="imagen(e)" [alt]="e.exerciseName" loading="lazy" (error)="respaldo($event, e)" />
                        <div>
                          <strong>{{ e.exerciseName }}</strong>
                          <span class="nf-ayuda">
                            {{ e.series }} × {{ e.repetitions }} · descanso {{ e.restSeconds }} s
                          </span>
                        </div>
                      </li>
                    }
                  </ol>
                }
              }
            </li>
          }
        </ul>
        @if (!esEntrenador()) {
          <p class="nf-ayuda">¿Quieres otra rutina? Pídesela a tu entrenador, quien la crea y te la asigna.</p>
        }
      }
    </section>
  `
})
export class RutinasComponent implements OnInit {
  private readonly api = inject(RutinasService);
  private readonly asignacionesApi = inject(AsignacionesService);
  private readonly sesion = inject(SessionService);

  protected readonly categorias = (Object.keys(ETIQUETA_CATEGORIA) as CategoriaRutina[]).map((valor) => ({
    valor,
    etiqueta: ETIQUETA_CATEGORIA[valor]
  }));
  protected readonly estadosCliente: { valor: EstadoFiltro; etiqueta: string }[] = [
    { valor: 'activas', etiqueta: 'Activas' },
    { valor: 'archivadas', etiqueta: 'Archivadas' },
    { valor: 'todas', etiqueta: 'Todas' }
  ];
  protected readonly esEntrenador = computed(() => this.sesion.roles().includes('trainer'));
  protected readonly rutinas = signal<ResumenRutina[]>([]);
  protected readonly alumnos = signal<Asignacion[]>([]);
  protected readonly abierta = signal<Rutina | null>(null);
  protected readonly filtroAlumno = signal<number | null>(null);
  protected readonly filtroCategoria = signal<'' | CategoriaRutina>('');
  protected readonly filtroEstado = signal<EstadoFiltro>('activas');
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly archivoPendiente = signal<ResumenRutina | null>(null);

  protected imagen = imagenEjercicio;

  /** Si la foto no carga, muestra la ilustración (NEX-162). */
  protected respaldo(evento: Event, e: { muscleGroup: string | null }) {
    usarRespaldo(evento, ilustracionEjercicio(e));
  }

  protected etiquetaCategoria(c: CategoriaRutina): string {
    return ETIQUETA_CATEGORIA[c];
  }

  protected etiquetaNivel(n: NivelRutina): string {
    return ETIQUETA_NIVEL[n];
  }

  ngOnInit() {
    if (this.esEntrenador()) {
      this.asignacionesApi.listar({ active: true }).subscribe((a) => this.alumnos.set(a));
    }
    this.recargar();
  }

  protected filtrar(cual: 'alumno' | 'categoria' | 'estado', valor: unknown) {
    if (cual === 'alumno') this.filtroAlumno.set(valor as number | null);
    else if (cual === 'categoria') this.filtroCategoria.set(valor as '' | CategoriaRutina);
    else this.filtroEstado.set(valor as EstadoFiltro);
    this.recargar();
  }

  protected alternarDetalle(r: ResumenRutina) {
    if (this.abierta()?.id === r.id) {
      this.abierta.set(null);
      return;
    }
    this.api.detalle(r.id).subscribe({
      next: (d) => this.abierta.set(d),
      error: (e: HttpErrorResponse) => this.error.set(errorDeApi(e).mensaje)
    });
  }

  protected confirmarArchivo() {
    const r = this.archivoPendiente();
    this.archivoPendiente.set(null);
    if (!r) return;
    this.error.set(null);
    this.api.archivar(r.id).subscribe({
      next: () => {
        this.abierta.set(null);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.error.set(errorDeApi(e).mensaje);
        this.recargar();
      }
    });
  }

  private recargar() {
    this.cargando.set(true);
    const estado = this.filtroEstado();
    this.api
      .listar({
        clientMemberId: this.esEntrenador() ? (this.filtroAlumno() ?? undefined) : undefined,
        category: this.filtroCategoria() || undefined,
        active: estado === 'todas' ? undefined : estado === 'activas'
      })
      .subscribe({
        next: (lista) => {
          this.rutinas.set(lista);
          this.cargando.set(false);
        },
        error: (e: HttpErrorResponse) => {
          this.error.set(errorDeApi(e).mensaje);
          this.cargando.set(false);
        }
      });
  }
}
