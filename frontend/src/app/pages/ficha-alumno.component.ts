import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Alumno, AsignacionesService } from '../core/asignaciones.service';
import { AsistenciaService, Ingreso } from '../core/asistencia.service';
import { errorDeApi } from '../core/establecimientos.service';
import { ETIQUETA_CATEGORIA, ResumenRutina, RutinasService } from '../core/rutinas.service';

const ZONA = 'America/Bogota';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function diaDe(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA });
}

/**
 * Ficha del alumno (mockup 14): datos de GET /my-students, rutinas del alumno (GET /routines?clientMemberId),
 * asistencia del mes (GET /check-ins?memberId) y archivar rutinas. Sin peso, notas ni objetivo (fase 2).
 */
@Component({
  selector: 'app-ficha-alumno',
  imports: [DatePipe, RouterLink],
  styles: `
    .volver {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      color: var(--texto);
    }
    .perfil {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-3);
    }
    .perfil .nf-avatar {
      width: 64px;
      height: 64px;
      font-size: 1.25rem;
      font-family: var(--fuente-titulo);
    }
    .perfil-datos {
      flex: 1 1 240px;
      min-width: 0;
    }
    .perfil-datos h1 {
      margin: 0 0 var(--espacio-2);
    }
    .datos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      gap: var(--espacio-3);
      margin-top: var(--espacio-3);
      align-items: start;
    }
    .calendario {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: var(--espacio-1);
      margin: var(--espacio-3) 0 0;
      padding: 0;
      list-style: none;
      text-align: center;
    }
    .calendario li {
      display: grid;
      place-items: center;
      min-height: 32px;
      font-size: 0.8125rem;
      color: var(--texto-suave);
      border: 1px solid var(--borde);
      border-radius: 8px;
    }
    .calendario li.hecho {
      font-weight: 700;
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .encabezado {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--espacio-2);
    }
    .encabezado h2 {
      margin: 0;
    }
    .rutinas {
      display: grid;
      gap: var(--espacio-12);
      margin: var(--espacio-3) 0 0;
      padding: 0;
      list-style: none;
    }
    .rutina {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-12);
      padding: var(--espacio-3);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .rutina-texto {
      flex: 1 1 200px;
      min-width: 0;
    }
    .rutina-texto strong,
    .rutina-texto .nf-ayuda {
      display: block;
    }
    .rutina-acciones {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
    }
    .confirmar {
      flex-basis: 100%;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2);
    }
    .confirmar p {
      margin: 0;
      flex: 1 1 240px;
    }
    @media (max-width: 1100px) {
      .cuerpo {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <a class="volver" routerLink="/mis-alumnos">← Mis alumnos</a>
      @if (cargando()) {
        <p class="nf-ayuda" role="status">Cargando…</p>
      } @else if (errorAlumno()) {
        <p class="nf-alerta" role="alert">{{ errorAlumno() }}</p>
      } @else if (alumno(); as a) {
        <div class="nf-tarjeta perfil">
          <span class="nf-avatar" aria-hidden="true">{{ iniciales() }}</span>
          <div class="perfil-datos">
            <h1>{{ a.name }}</h1>
            <ul class="datos">
              <li class="nf-chip">{{ a.age !== null ? a.age + ' años' : 'Edad no registrada' }}</li>
              <li class="nf-chip">
                Última entrada: {{ a.lastCheckIn ? (a.lastCheckIn | date: 'dd/MM/yyyy') : 'sin asistencias' }}
              </li>
              <li class="nf-chip">
                {{ a.activeRoutines }} {{ a.activeRoutines === 1 ? 'rutina activa' : 'rutinas activas' }}
              </li>
            </ul>
            @if (a.emergencyContact; as c) {
              <p class="nf-ayuda">
                Emergencia: {{ c.fullName }} ({{ c.relationship }})
                <a [href]="'tel:' + c.phone">{{ c.phone }}</a>
              </p>
            } @else {
              <p class="nf-ayuda">Sin contacto de emergencia.</p>
            }
          </div>
          <a class="nf-boton" routerLink="/rutinas/nueva" [queryParams]="{ alumno: a.memberId }">
            Crear rutina para {{ primerNombre() }}
          </a>
        </div>

        <div class="cuerpo">
          <section class="nf-tarjeta" aria-labelledby="asistencia-mes">
            <div class="encabezado">
              <h2 id="asistencia-mes">Asistencia de {{ mes }}</h2>
              @if (!cargandoIngresos() && !errorIngresos()) {
                <span class="nf-insignia">{{ diasConEntrada().size }} {{ diasConEntrada().size === 1 ? 'día' : 'días' }}</span>
              }
            </div>
            @if (cargandoIngresos()) {
              <p class="nf-ayuda" role="status">Cargando asistencia…</p>
            } @else if (errorIngresos()) {
              <p class="nf-alerta" role="alert">{{ errorIngresos() }}</p>
            } @else {
              <ol class="calendario" aria-label="Días del mes con entrada">
                @for (d of dias(); track d.numero) {
                  <li [class.hecho]="d.hecho" [attr.aria-label]="'Día ' + d.numero + (d.hecho ? ', con entrada' : ', sin entrada')">
                    {{ d.numero }}
                  </li>
                }
              </ol>
            }
          </section>

          <section class="nf-tarjeta" aria-labelledby="rutinas-alumno">
            <div class="encabezado">
              <h2 id="rutinas-alumno">Rutinas</h2>
            </div>
            @if (errorAccion()) {
              <p class="nf-alerta" role="alert">{{ errorAccion() }}</p>
            }
            @if (cargandoRutinas()) {
              <p class="nf-ayuda" role="status">Cargando rutinas…</p>
            } @else if (errorRutinas()) {
              <p class="nf-alerta" role="alert">{{ errorRutinas() }}</p>
            } @else if (rutinas().length === 0) {
              <p class="nf-vacio">Este alumno aún no tiene rutinas. Crea la primera con el botón de arriba.</p>
            } @else {
              <ul class="rutinas">
                @for (r of rutinas(); track r.id) {
                  <li class="rutina">
                    <span class="rutina-texto">
                      <strong>{{ r.name }}</strong>
                      <span class="nf-ayuda">
                        {{ r.category ? etiquetaCategoria[r.category] + ' · ' : '' }}{{ r.exerciseCount }}
                        {{ r.exerciseCount === 1 ? 'ejercicio' : 'ejercicios' }}
                      </span>
                    </span>
                    @if (r.active) {
                      <span class="rutina-acciones">
                        <a class="nf-boton-sec" [routerLink]="['/rutinas', r.id, 'editar']" [attr.aria-label]="'Editar ' + r.name">Editar</a>
                        <button type="button" class="nf-boton-sec" (click)="pedirArchivar(r.id)" [attr.aria-label]="'Archivar ' + r.name">
                          Archivar
                        </button>
                      </span>
                    } @else {
                      <span class="nf-insignia">Archivada</span>
                    }
                    @if (porArchivar() === r.id) {
                      <div class="confirmar" role="alertdialog" [attr.aria-label]="'Confirmar archivar ' + r.name">
                        <p>Al archivarla queda de solo lectura y ya no se puede modificar.</p>
                        <button type="button" class="nf-boton" [disabled]="archivando()" (click)="archivar(r)">
                          {{ archivando() ? 'Archivando…' : 'Archivar rutina' }}
                        </button>
                        <button type="button" class="nf-boton-sec" (click)="porArchivar.set(null)">Cancelar</button>
                      </div>
                    }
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
export class FichaAlumnoComponent implements OnInit {
  private readonly ruta = inject(ActivatedRoute);
  private readonly asignaciones = inject(AsignacionesService);
  private readonly asistencia = inject(AsistenciaService);
  private readonly rutinasApi = inject(RutinasService);

  protected readonly etiquetaCategoria = ETIQUETA_CATEGORIA;
  protected readonly alumno = signal<Alumno | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorAlumno = signal<string | null>(null);

  protected readonly ingresos = signal<Ingreso[]>([]);
  protected readonly cargandoIngresos = signal(true);
  protected readonly errorIngresos = signal<string | null>(null);

  protected readonly rutinas = signal<ResumenRutina[]>([]);
  protected readonly cargandoRutinas = signal(true);
  protected readonly errorRutinas = signal<string | null>(null);

  protected readonly porArchivar = signal<number | null>(null);
  protected readonly archivando = signal(false);
  protected readonly errorAccion = signal<string | null>(null);

  private readonly hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
  protected readonly mes = MESES[Number(this.hoy.split('-')[1]) - 1];

  protected readonly iniciales = computed(() =>
    (this.alumno()?.name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('')
  );
  protected readonly primerNombre = computed(() => (this.alumno()?.name ?? '').split(/\s+/)[0]);

  protected readonly diasConEntrada = computed(() => new Set(this.ingresos().map((i) => Number(diaDe(i.checkInAt).split('-')[2]))));
  protected readonly dias = computed(() => {
    const [anio, mes] = this.hoy.split('-').map(Number);
    const total = new Date(anio, mes, 0).getDate();
    const con = this.diasConEntrada();
    return Array.from({ length: total }, (_, i) => ({ numero: i + 1, hecho: con.has(i + 1) }));
  });

  ngOnInit() {
    const memberId = Number(this.ruta.snapshot.paramMap.get('id'));
    this.asignaciones.misAlumnos().subscribe({
      next: (lista) => {
        const a = lista.find((x) => x.memberId === memberId) ?? null;
        this.alumno.set(a);
        this.cargando.set(false);
        if (!a) {
          this.errorAlumno.set('No encontramos a este alumno entre los que tienes asignados.');
          return;
        }
        this.cargarIngresos(memberId);
        this.cargarRutinas(memberId);
      },
      error: (e: HttpErrorResponse) => {
        this.errorAlumno.set(errorDeApi(e).mensaje);
        this.cargando.set(false);
      }
    });
  }

  private cargarIngresos(memberId: number) {
    this.asistencia.listar({ memberId, from: `${this.hoy.slice(0, 8)}01`, to: this.hoy }).subscribe({
      next: (l) => {
        this.ingresos.set(l);
        this.cargandoIngresos.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorIngresos.set(errorDeApi(e).mensaje);
        this.cargandoIngresos.set(false);
      }
    });
  }

  private cargarRutinas(memberId: number) {
    this.rutinasApi.listar({ clientMemberId: memberId }).subscribe({
      next: (l) => {
        this.rutinas.set(l);
        this.cargandoRutinas.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorRutinas.set(errorDeApi(e).mensaje);
        this.cargandoRutinas.set(false);
      }
    });
  }

  protected pedirArchivar(id: number) {
    this.errorAccion.set(null);
    this.porArchivar.set(id);
  }

  protected archivar(r: ResumenRutina) {
    this.archivando.set(true);
    this.rutinasApi.archivar(r.id).subscribe({
      next: () => {
        this.rutinas.update((l) => l.map((x) => (x.id === r.id ? { ...x, active: false } : x)));
        this.alumno.update((a) => (a ? { ...a, activeRoutines: Math.max(0, a.activeRoutines - 1) } : a));
        this.porArchivar.set(null);
        this.archivando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorAccion.set(errorDeApi(e).mensaje);
        this.porArchivar.set(null);
        this.archivando.set(false);
      }
    });
  }
}
