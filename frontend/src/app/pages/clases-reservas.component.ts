import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Clase, ClasesService } from '../core/clases.service';
import { Membresia, MembresiasService } from '../core/membresias.service';
import { Reserva, ReservasService } from '../core/reservas.service';
import { Sede, SedesService } from '../core/sedes.service';

const ZONA = 'America/Bogota';
const DIA_MS = 86_400_000;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

interface Dia {
  fecha: string;
  nombre: string;
  numero: number;
}

function aMs(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

function aFecha(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Colombia no cambia de hora: un día local va de las 00:00 a las 00:00 del siguiente con -05:00. */
function instante(fecha: string): string {
  return `${fecha}T00:00:00-05:00`;
}

/**
 * Clases y reservas del Cliente (mockup 10): selector de día y de sede, reservar y cancelar. Une lo que antes eran
 * «Clases» y «Reservas» para el Cliente; esas dos pantallas siguen existiendo para los demás roles.
 */
@Component({
  selector: 'app-clases-reservas',
  imports: [FormsModule],
  styles: `
    .contenido {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .dias {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: var(--espacio-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .dias button {
      display: grid;
      place-items: center;
      gap: 2px;
      width: 100%;
      min-height: 64px;
      font: inherit;
      color: var(--texto);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      cursor: pointer;
    }
    .dias button[aria-pressed='true'] {
      color: var(--lateral-texto);
      background: var(--lateral);
      border-color: var(--lateral);
    }
    .dias small {
      font-size: 0.75rem;
    }
    .dias strong {
      font-family: var(--fuente-titulo);
      font-size: 1.25rem;
    }
    .controles {
      display: flex;
      align-items: end;
      gap: var(--espacio-2);
      flex-wrap: wrap;
    }
    .clase {
      display: grid;
      grid-template-columns: 72px minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--espacio-2);
      padding: var(--espacio-2) 0;
      border-top: 1px solid var(--borde);
    }
    .clase:first-child {
      border-top: 0;
    }
    .clase-hora {
      font-family: var(--fuente-titulo);
      font-size: 1.25rem;
      font-weight: 700;
    }
    .clase-hora small {
      display: block;
      font-family: var(--fuente-texto, inherit);
      font-size: 0.8125rem;
      font-weight: 400;
      color: var(--texto-suave);
    }
    .lista {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .reserva {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-2);
      padding: var(--espacio-2) 0;
      border-top: 1px solid var(--borde);
    }
    .reserva strong,
    .reserva .nf-ayuda,
    .clase strong,
    .clase .nf-ayuda {
      display: block;
    }
    .reserva:first-child {
      border-top: 0;
    }
    @media (max-width: 1100px) {
      .contenido {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <div>
          <p class="nf-fecha">{{ rotuloSemana() }}</p>
          <h1>Clases y reservas</h1>
        </div>
        <div class="controles">
          <label class="nf-campo">
            <span>Sede</span>
            <select class="nf-entrada" name="sede" [ngModel]="sedeId()" (ngModelChange)="cambiarSede($event)">
              <option [ngValue]="null">Todas las sedes</option>
              @for (s of sedes(); track s.id) {
                <option [ngValue]="s.id">{{ s.name }}</option>
              }
            </select>
          </label>
        </div>
      </div>

      @if (mensaje(); as m) {
        <p class="nf-alerta" role="alert">
          {{ m }}
          <button type="button" class="nf-boton-texto" (click)="mensaje.set(null)">Cerrar</button>
        </p>
      }

      @if (aviso(); as a) {
        <p class="nf-ayuda" role="status">{{ a }}</p>
      }
      @if (porCancelar(); as r) {
        <div class="nf-alerta" role="alertdialog" aria-label="Confirmar cancelación">
          <p>¿Cancelar tu reserva de «{{ r.className }}» ({{ etiquetaInicio(r.classStartsAt) }})? Se libera tu cupo.</p>
          <div class="controles">
            <button type="button" class="nf-boton" [disabled]="trabajando()" (click)="confirmarCancelar()">Sí, cancelar reserva</button>
            <button type="button" class="nf-boton-sec" [disabled]="trabajando()" (click)="porCancelar.set(null)">Mantener reserva</button>
          </div>
        </div>
      }

      <div class="controles">
        <button type="button" class="nf-boton-sec" (click)="moverSemana(-7)">Semana anterior</button>
        <button type="button" class="nf-boton-sec" (click)="moverSemana(7)">Semana siguiente</button>
      </div>
      <ul class="dias" aria-label="Días de la semana">
        @for (d of semana(); track d.fecha) {
          <li>
            <button type="button" [attr.aria-pressed]="d.fecha === dia()" (click)="elegirDia(d.fecha)">
              <small>{{ d.nombre }}</small>
              <strong>{{ d.numero }}</strong>
            </button>
          </li>
        }
      </ul>

      <div class="contenido">
        <section class="nf-tarjeta" aria-labelledby="t-clases">
          <h2 id="t-clases">Clases del {{ rotuloDia() }}</h2>
          @if (cargando()) {
            <p class="nf-ayuda" role="status">Cargando clases…</p>
          } @else if (errorClases()) {
            <p class="nf-alerta" role="alert">
              No pudimos cargar las clases.
              <button type="button" class="nf-boton-texto" (click)="cargarClases()">Reintentar</button>
            </p>
          } @else if (clases().length === 0) {
            <p class="nf-vacio">No hay clases para reservar este día. Prueba con otro día u otra sede.</p>
          } @else {
            <ul class="lista">
              @for (c of clases(); track c.id) {
                <li class="clase">
                  <span class="clase-hora">
                    {{ hora(c.startsAt) }}
                    <small>{{ c.durationMinutes }} min</small>
                  </span>
                  <span>
                    <strong>{{ c.name }}</strong>
                    <span class="nf-ayuda">
                      {{ c.branchName }}
                      @if (c.trainerName) {
                        · {{ c.trainerName }}
                      }
                    </span>
                    <span class="nf-ayuda">
                      {{ c.freeSlots === 0 ? 'Sin cupos' : c.freeSlots + (c.freeSlots === 1 ? ' cupo libre' : ' cupos libres') }}
                    </span>
                    @if (!reservaDe(c.id) && sinMembresia(); as motivo) {
                      <span class="nf-ayuda">{{ motivo }}</span>
                    }
                  </span>
                  @if (reservaDe(c.id); as r) {
                    <button type="button" class="nf-boton-sec" [disabled]="trabajando()" (click)="cancelar(r)">Cancelar reserva</button>
                  } @else {
                    <button type="button" class="nf-boton" [disabled]="c.freeSlots === 0 || trabajando() || !!sinMembresia()" [attr.title]="sinMembresia()" (click)="reservar(c)">
                      {{ c.freeSlots === 0 ? 'Clase llena' : 'Reservar' }}
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </section>

        <section class="nf-tarjeta" aria-labelledby="t-reservas">
          <div class="nf-cabecera">
            <h2 id="t-reservas">Mis reservas</h2>
            <span class="nf-ayuda">{{ proximas().length }} {{ proximas().length === 1 ? 'próxima' : 'próximas' }}</span>
          </div>
          @if (errorReservas()) {
            <p class="nf-alerta" role="alert">No pudimos cargar tus reservas.</p>
          } @else if (proximas().length === 0) {
            <p class="nf-ayuda">Aún no tienes reservas. Elige una clase y pulsa Reservar.</p>
          } @else {
            <ul class="lista">
              @for (r of proximas(); track r.id) {
                <li class="reserva">
                  <span>
                    <strong>{{ r.className }}</strong>
                    <span class="nf-ayuda">{{ etiquetaInicio(r.classStartsAt) }} · {{ r.branchName }}</span>
                  </span>
                  <button type="button" class="nf-boton-sec" [disabled]="trabajando()" (click)="cancelar(r)">Cancelar reserva</button>
                </li>
              }
            </ul>
          }
          <p class="nf-ayuda">
            Puedes cancelar hasta que empiece la clase. Si tu membresía se suspende, tus reservas futuras se cancelan.
          </p>
        </section>
      </div>
    </section>
  `
})
export class ClasesReservasComponent implements OnInit {
  private readonly clasesApi = inject(ClasesService);
  private readonly reservasApi = inject(ReservasService);
  private readonly sedesApi = inject(SedesService);
  private readonly membresiasApi = inject(MembresiasService);

  private readonly hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA });

  protected readonly sedes = signal<Sede[]>([]);
  protected readonly sedeId = signal<number | null>(null);
  protected readonly dia = signal(this.hoy);
  protected readonly lunes = signal(this.lunesDe(this.hoy));
  protected readonly clases = signal<Clase[]>([]);
  protected readonly reservas = signal<Reserva[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorClases = signal(false);
  protected readonly errorReservas = signal(false);
  protected readonly trabajando = signal(false);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly porCancelar = signal<Reserva | null>(null);
  /** null mientras carga o si falla: no se bloquea y el servidor decide (como en Inicio). */
  private readonly membresias = signal<Membresia[] | null>(null);

  /** Motivo por el que no puede reservar, o null si puede (o no se sabe). */
  protected readonly sinMembresia = computed<string | null>(() => {
    const lista = this.membresias();
    if (lista === null || lista.some((m) => m.effectiveStatus === 'current')) return null;
    return lista.some((m) => m.effectiveStatus === 'suspended')
      ? 'Tu membresía está suspendida: no puedes reservar. Pregunta en recepción.'
      : 'Necesitas una membresía vigente';
  });

  protected readonly semana = computed<Dia[]>(() =>
    Array.from({ length: 7 }, (_, i) => {
      const fecha = aFecha(aMs(this.lunes()) + i * DIA_MS);
      return { fecha, nombre: DIAS[new Date(aMs(fecha)).getUTCDay()], numero: Number(fecha.slice(8)) };
    })
  );
  protected readonly rotuloSemana = computed(() => {
    const s = this.semana();
    const [, m1, d1] = s[0].fecha.split('-').map(Number);
    const [, m2, d2] = s[6].fecha.split('-').map(Number);
    return m1 === m2
      ? `Semana del ${d1} al ${d2} de ${MESES[m2 - 1]}`
      : `Semana del ${d1} de ${MESES[m1 - 1]} al ${d2} de ${MESES[m2 - 1]}`;
  });
  protected readonly rotuloDia = computed(() => {
    const [, m, d] = this.dia().split('-').map(Number);
    return this.dia() === this.hoy ? `día de hoy (${d} de ${MESES[m - 1]})` : `${d} de ${MESES[m - 1]}`;
  });
  protected readonly proximas = computed(() =>
    this.reservas()
      .filter((r) => r.status === 'confirmed' && new Date(r.classStartsAt).getTime() >= Date.now())
      .sort((a, b) => a.classStartsAt.localeCompare(b.classStartsAt))
  );

  ngOnInit() {
    this.sedesApi.listar().subscribe({
      next: (lista) => this.sedes.set(lista.filter((s) => s.active)),
      error: () => undefined
    });
    this.membresiasApi.listar().subscribe({
      next: (lista) => this.membresias.set(lista),
      error: () => undefined
    });
    this.cargarReservas();
    this.abrirPrimeraConClases();
  }

  /**
   * Solo al abrir la pantalla: si hoy no hay clases reservables, abre el primer día con clases de las próximas 4 semanas.
   * No se repite al cambiar de día, de semana ni de sede.
   */
  private abrirPrimeraConClases() {
    this.clasesApi.listar({ from: instante(this.hoy), to: instante(aFecha(aMs(this.hoy) + 28 * DIA_MS)), size: 50 }).subscribe({
      next: (p) => {
        const dias = p.content.map((c) => new Date(c.startsAt).toLocaleDateString('en-CA', { timeZone: ZONA })).sort();
        if (dias.length > 0 && dias[0] > this.hoy) {
          this.dia.set(dias[0]);
          this.lunes.set(this.lunesDe(dias[0]));
        }
        this.cargarClases();
      },
      error: () => this.cargarClases()
    });
  }

  private lunesDe(fecha: string): string {
    const dow = new Date(aMs(fecha)).getUTCDay();
    return aFecha(aMs(fecha) - ((dow + 6) % 7) * DIA_MS);
  }

  protected cargarClases() {
    this.cargando.set(true);
    this.errorClases.set(false);
    const dia = this.dia();
    this.clasesApi
      .listar({
        branchId: this.sedeId() ?? undefined,
        from: instante(dia),
        to: instante(aFecha(aMs(dia) + DIA_MS)),
        size: 50
      })
      .subscribe({
        next: (p) => {
          if (dia !== this.dia()) return;
          this.clases.set(p.content);
          this.cargando.set(false);
        },
        error: () => {
          this.errorClases.set(true);
          this.cargando.set(false);
        }
      });
  }

  private cargarReservas() {
    this.errorReservas.set(false);
    this.reservasApi.listar({ status: 'confirmed' }).subscribe({
      next: (r) => this.reservas.set(r),
      error: () => this.errorReservas.set(true)
    });
  }

  protected elegirDia(fecha: string) {
    this.dia.set(fecha);
    this.cargarClases();
  }

  protected moverSemana(dias: number) {
    const nuevoLunes = aFecha(aMs(this.lunes()) + dias * DIA_MS);
    this.lunes.set(nuevoLunes);
    this.elegirDia(nuevoLunes <= this.hoy && this.hoy < aFecha(aMs(nuevoLunes) + 7 * DIA_MS) ? this.hoy : nuevoLunes);
  }

  protected cambiarSede(id: number | null) {
    this.sedeId.set(id);
    this.cargarClases();
  }

  protected reservaDe(classId: number): Reserva | undefined {
    return this.reservas().find((r) => r.classId === classId && r.status === 'confirmed');
  }

  protected reservar(c: Clase) {
    if (this.trabajando()) return;
    this.trabajando.set(true);
    this.mensaje.set(null);
    this.reservasApi.reservar(c.id).subscribe({
      next: () => {
        this.trabajando.set(false);
        this.cargarReservas();
        this.cargarClases();
      },
      error: (e) => {
        this.trabajando.set(false);
        this.mensaje.set(e.error?.message ?? 'No se pudo reservar la clase. Inténtalo de nuevo.');
        this.cargarClases();
      }
    });
  }

  /** Pide confirmación antes de cancelar: el botón de la lista y el del día llegan aquí. */
  protected cancelar(r: Reserva) {
    this.aviso.set(null);
    this.porCancelar.set(r);
  }

  protected confirmarCancelar() {
    const r = this.porCancelar();
    if (!r || this.trabajando()) return;
    this.trabajando.set(true);
    this.mensaje.set(null);
    this.reservasApi.cancelar(r.id).subscribe({
      next: () => {
        this.trabajando.set(false);
        this.porCancelar.set(null);
        this.aviso.set(`Cancelaste tu reserva de «${r.className}».`);
        this.cargarReservas();
        this.cargarClases();
      },
      error: (e) => {
        this.trabajando.set(false);
        this.porCancelar.set(null);
        this.mensaje.set(e.error?.message ?? 'No se pudo cancelar la reserva. Inténtalo de nuevo.');
      }
    });
  }

  protected hora(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA });
  }

  protected etiquetaInicio(iso: string): string {
    const fecha = new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONA });
    const [, m, d] = fecha.split('-').map(Number);
    const cuando = fecha === this.hoy ? 'Hoy' : `${d} ${MESES[m - 1].slice(0, 3)}`;
    return `${cuando} · ${this.hora(iso)}`;
  }
}
