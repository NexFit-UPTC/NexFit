import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  DatosEstablecimiento,
  errorDeApi,
  EstablecimientosService,
  ResumenEstablecimiento
} from '../core/establecimientos.service';

const ZONA_POR_DEFECTO = 'America/Bogota';
/** Mismos límites y formato que el backend (EstablishmentController). */
const LONGITUD_MAXIMA = 150;
const FORMATO_CORREO = /^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/;
/** Zonas más usadas: un selector evita que una errata guarde una zona inválida (M04). */
const ZONAS = [
  'America/Bogota',
  'America/Mexico_City',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'Europe/Madrid',
  'UTC'
];

@Component({
  selector: 'app-establecimientos',
  imports: [FormsModule, RouterLink],
  styles: `
    .nombre-gimnasio {
      min-width: 160px;
    }
    .nf-acciones-celda button {
      white-space: nowrap;
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Gimnasios</h1>
        <button type="button" class="nf-boton" (click)="nuevo()">Crear gimnasio</button>
      </div>

    @if (formulario(); as f) {
      <form class="nf-tarjeta nf-formulario" (ngSubmit)="guardar()" novalidate>
        <h2>{{ editandoId() === null ? 'Nuevo gimnasio' : 'Editar gimnasio' }}</h2>
        <label class="nf-campo">
          Nombre
          <input class="nf-entrada" name="name" [(ngModel)]="f.name" />
        </label>
        @if (errores()['name']) {
          <p class="nf-error-campo" role="alert">{{ errores()['name'] }}</p>
        }
        <label class="nf-campo">
          Correo de contacto
          <input class="nf-entrada" name="contactEmail" type="email" [(ngModel)]="f.contactEmail" />
        </label>
        @if (errores()['contactEmail']) {
          <p class="nf-error-campo" role="alert">{{ errores()['contactEmail'] }}</p>
        }
        <label class="nf-campo">
          Zona horaria
          <select class="nf-entrada" name="timezone" [(ngModel)]="f.timezone">
            @for (z of zonasConActual(); track z) {
              <option [value]="z">{{ z }}</option>
            }
          </select>
          <span class="nf-ayuda">Define a qué hora vencen las membresías y se programan las clases. Ejemplo: America/Bogota.</span>
        </label>
        @if (errores()['timezone']) {
          <p class="nf-error-campo" role="alert">{{ errores()['timezone'] }}</p>
        }
        @if (errorGeneral()) {
          <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
        }
        <div class="nf-acciones">
          <button type="submit" class="nf-boton" [disabled]="guardando()">Guardar</button>
          <button type="button" class="nf-boton-sec" (click)="cancelar()">Cancelar</button>
        </div>
      </form>
    }

    @if (creado(); as c) {
      <p class="nf-ayuda" role="status">
        Gimnasio «{{ c.name }}» creado. Aún no tiene Administrador:
        <a [routerLink]="['/administrador']" [queryParams]="{ org: c.id }">Asignar administrador a {{ c.name }}</a>
      </p>
    }
    @if (error()) {
      <p class="nf-alerta" role="alert">{{ error() }}</p>
    }
    @if (errorActivo()) {
      <p class="nf-alerta" role="alert">{{ errorActivo() }}</p>
    }
    @if (cargando()) {
      <p class="nf-ayuda">Cargando…</p>
    } @else if (lista().length === 0) {
      <p class="nf-vacio">No hay gimnasios.</p>
    } @else {
      <div class="nf-tabla-envoltorio">
      <table class="nf-tabla">
        <thead>
          <tr>
            <th>Nombre</th>
            <th>Correo de contacto</th>
            <th>Zona horaria</th>
            <th>Estado</th>
            <th>Sedes</th>
            <th>Clientes</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          @for (e of lista(); track e.id) {
            <tr>
              <td class="nombre-gimnasio">{{ e.name }}</td>
              <td>{{ e.contactEmail }}</td>
              <td>{{ e.timezone }}</td>
              <td>
                <span class="nf-insignia" [class.ok]="e.active">{{ e.active ? 'Activo' : 'Inactivo' }}</span>
              </td>
              <td>{{ e.branchCount }}</td>
              <td>{{ e.clientCount }}</td>
              <td class="nf-acciones-celda">
                <button type="button" class="nf-boton-sec" (click)="editar(e)">Editar</button>
                <button type="button" class="nf-boton-sec" [disabled]="cambiandoActivo() === e.id"
                        (click)="cambiarActivo(e)">{{ e.active ? 'Desactivar' : 'Reactivar' }}</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
      </div>
    }
    </section>
  `
})
export class EstablecimientosComponent implements OnInit {
  private readonly api = inject(EstablecimientosService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly creado = signal<{ id: number; name: string } | null>(null);
  protected readonly zonasConActual = computed(() => {
    const actual = this.formulario()?.timezone;
    return actual && !ZONAS.includes(actual) ? [actual, ...ZONAS] : ZONAS;
  });

  protected readonly lista = signal<ResumenEstablecimiento[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly cambiandoActivo = signal<number | null>(null);
  protected readonly errorActivo = signal<string | null>(null);

  protected readonly formulario = signal<DatosEstablecimiento | null>(null);
  protected readonly editandoId = signal<number | null>(null);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);

  private pedidoAtendido = false;

  ngOnInit() {
    this.recargar();
  }

  /** Desde el panel de Plataforma: ?nuevo=1 abre la creación y ?editar=<id> abre la edición de ese gimnasio (M02). */
  private atenderPedido() {
    const params = this.ruta.snapshot.queryParamMap;
    if (params.get('nuevo') === '1') {
      this.nuevo();
      return;
    }
    const id = Number(params.get('editar'));
    const e = Number.isInteger(id) ? this.lista().find((x) => x.id === id) : undefined;
    if (e) this.editar(e);
  }

  protected nuevo() {
    this.abrir(null, { name: '', contactEmail: '', timezone: ZONA_POR_DEFECTO });
  }

  protected editar(e: ResumenEstablecimiento) {
    this.abrir(e.id, { name: e.name, contactEmail: e.contactEmail, timezone: e.timezone });
  }

  protected cancelar() {
    this.formulario.set(null);
  }

  protected guardar() {
    const datos = this.formulario();
    if (!datos) return;
    const id = this.editandoId();
    this.errorGeneral.set(null);
    const invalidos = this.validar(datos);
    if (Object.keys(invalidos).length > 0) {
      this.errores.set(invalidos);
      return;
    }
    this.guardando.set(true);
    this.errores.set({});
    const peticion = id === null ? this.api.crear(datos) : this.api.editar(id, datos);
    peticion.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.formulario.set(null);
        this.creado.set(id === null ? { id: guardado.id, name: guardado.name } : null);
        this.recargar();
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const { campo, mensaje } = errorDeApi(e);
        if (campo) this.errores.set({ [campo]: mensaje });
        else this.errorGeneral.set(mensaje);
      }
    });
  }

  protected cambiarActivo(e: ResumenEstablecimiento) {
    this.errorActivo.set(null);
    this.cambiandoActivo.set(e.id);
    this.api.cambiarActivo(e.id, !e.active).subscribe({
      next: () => {
        this.cambiandoActivo.set(null);
        this.recargar();
      },
      error: (err: HttpErrorResponse) => {
        this.cambiandoActivo.set(null);
        const { mensaje } = errorDeApi(err);
        this.errorActivo.set(mensaje);
      }
    });
  }

  /**
   * Valida nombre y correo antes de enviar, con los mismos mensajes del backend. El servidor sigue
   * validando: esto solo evita un viaje cuando ya se sabe que el dato se rechazaría.
   */
  private validar(datos: DatosEstablecimiento): Record<string, string> {
    const errores: Record<string, string> = {};
    const nombre = datos.name.trim();
    const correo = datos.contactEmail.trim();
    if (!nombre) {
      errores['name'] = 'El nombre es obligatorio';
    } else if (nombre.length > LONGITUD_MAXIMA) {
      errores['name'] = `El nombre no puede superar ${LONGITUD_MAXIMA} caracteres`;
    }
    if (!correo) {
      errores['contactEmail'] = 'El correo de contacto es obligatorio';
    } else if (correo.length > LONGITUD_MAXIMA) {
      errores['contactEmail'] = `El correo de contacto no puede superar ${LONGITUD_MAXIMA} caracteres`;
    } else if (!FORMATO_CORREO.test(correo)) {
      errores['contactEmail'] = 'El correo de contacto no es válido';
    }
    return errores;
  }

  private abrir(id: number | null, datos: DatosEstablecimiento) {
    this.editandoId.set(id);
    this.creado.set(null);
    this.errores.set({});
    this.errorGeneral.set(null);
    this.formulario.set(datos);
  }

  private recargar() {
    this.cargando.set(true);
    this.api.listar().subscribe({
      next: (datos) => {
        this.lista.set(datos);
        this.error.set(null);
        this.cargando.set(false);
        if (!this.pedidoAtendido) {
          this.pedidoAtendido = true;
          this.atenderPedido();
        }
      },
      error: () => {
        this.error.set('No se pudo cargar el listado.');
        this.cargando.set(false);
      }
    });
  }
}
