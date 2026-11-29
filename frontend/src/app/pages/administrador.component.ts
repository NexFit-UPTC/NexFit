import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  DatosAdministrador,
  errorDeApi,
  EstablecimientosService,
  ResultadoAsignacion,
  ResumenEstablecimiento
} from '../core/establecimientos.service';

function vacio(): DatosAdministrador {
  return { documentType: 'CC', documentNumber: '', firstName: '', lastName: '', birthDate: '', email: '' };
}

@Component({
  selector: 'app-administrador',
  imports: [FormsModule],
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Administrador</h1>
      </div>
    <label class="nf-campo">
      Gimnasio
      <select class="nf-entrada" name="org" [ngModel]="orgId()" (ngModelChange)="elegir($event)">
        <option [ngValue]="null">Selecciona…</option>
        @for (e of establecimientos(); track e.id) {
          <option [ngValue]="e.id">{{ e.name }}</option>
        }
      </select>
    </label>

    @if (orgId() !== null) {
      <section class="nf-tarjeta">
        <h2>Administrador vigente</h2>
        <p class="nf-ayuda">
          Cada gimnasio tiene un solo Administrador; asignar a otra persona reemplaza al actual.
          Revoca al Administrador del gimnasio elegido sin reemplazarlo: el gimnasio queda sin Administrador
          (como uno recién creado) hasta que asignes a otra persona. Su sesión se cierra de inmediato.
        </p>
        @if (confirmandoRevocar()) {
          <p class="nf-alerta" role="alert">¿Seguro que quieres revocar al Administrador vigente?</p>
          <div class="nf-acciones">
            <button type="button" class="nf-boton" [disabled]="revocando()" (click)="revocar()">Sí, revocar</button>
            <button type="button" class="nf-boton-sec" (click)="confirmandoRevocar.set(false)">Cancelar</button>
          </div>
        } @else {
          <button type="button" class="nf-boton-sec" (click)="confirmandoRevocar.set(true)">Revocar Administrador</button>
        }
        @if (mensajeRevocar(); as m) {
          <p [class]="m.ok ? 'nf-ayuda' : 'nf-alerta'" [attr.role]="m.ok ? 'status' : 'alert'">{{ m.texto }}</p>
        }
      </section>

      <form class="nf-tarjeta nf-formulario" (ngSubmit)="asignar()" novalidate>
        <label class="nf-campo">
          Tipo de documento
          <select class="nf-entrada" name="documentType" [(ngModel)]="datos.documentType">
            <option value="CC">CC</option>
            <option value="CE">CE</option>
            <option value="PPT">PPT</option>
            <option value="PA">PA</option>
          </select>
        </label>
        <label class="nf-campo">
          Número de documento
          <input class="nf-entrada" name="documentNumber" [(ngModel)]="datos.documentNumber"
                 (ngModelChange)="reiniciarBusqueda()" />
        </label>
        <button type="button" class="nf-boton-sec" (click)="buscar()">Buscar persona</button>
        @if (existente()) {
          <p>{{ existente() }}</p>
        }
        @if (errores()['documentType']) {
          <p class="nf-error-campo" role="alert">{{ errores()['documentType'] }}</p>
        }
        @if (errores()['documentNumber']) {
          <p class="nf-error-campo" role="alert">{{ errores()['documentNumber'] }}</p>
        }
        <label class="nf-campo">
          Nombre
          <input class="nf-entrada" name="firstName" [(ngModel)]="datos.firstName" [disabled]="bloqueado()" />
        </label>
        @if (errores()['firstName']) {
          <p class="nf-error-campo" role="alert">{{ errores()['firstName'] }}</p>
        }
        <label class="nf-campo">
          Apellido
          <input class="nf-entrada" name="lastName" [(ngModel)]="datos.lastName" [disabled]="bloqueado()" />
        </label>
        @if (errores()['lastName']) {
          <p class="nf-error-campo" role="alert">{{ errores()['lastName'] }}</p>
        }
        <label class="nf-campo">
          Fecha de nacimiento
          <input class="nf-entrada" name="birthDate" type="date" [(ngModel)]="datos.birthDate" [disabled]="bloqueado()" />
        </label>
        @if (errores()['birthDate']) {
          <p class="nf-error-campo" role="alert">{{ errores()['birthDate'] }}</p>
        }
        <label class="nf-campo">
          Correo
          <input class="nf-entrada" name="email" type="email" [(ngModel)]="datos.email" [disabled]="bloqueado()" />
        </label>
        @if (errores()['email']) {
          <p class="nf-error-campo" role="alert">{{ errores()['email'] }}</p>
        }
        @if (bloqueado()) {
          <p class="nf-ayuda">Estos datos son los de la persona ya registrada y no se pueden modificar aquí.</p>
        }
        @if (errorGeneral()) {
          <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
        }
        <button type="submit" class="nf-boton" [disabled]="guardando()">Crear / asignar Administrador</button>
      </form>
    }

    @if (resultado(); as r) {
      @if (r.temporaryPassword) {
        <section class="nf-tarjeta nf-aviso" role="status">
          <p>Administrador creado. Contraseña temporal (se muestra una sola vez):</p>
          <p>
            <code>{{ r.temporaryPassword }}</code>
          </p>
          <button type="button" class="nf-boton-sec" (click)="cerrarResultado()">Ya la copié</button>
        </section>
      } @else {
        <section class="nf-tarjeta nf-aviso" role="status">
          <p>{{ r.firstName }} {{ r.lastName }} ya existía y quedó asignado como Administrador.</p>
          <button type="button" class="nf-boton-sec" (click)="cerrarResultado()">Cerrar</button>
        </section>
      }
    }
    </section>
  `
})
export class AdministradorComponent implements OnInit {
  private readonly api = inject(EstablecimientosService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly establecimientos = signal<ResumenEstablecimiento[]>([]);
  protected readonly orgId = signal<number | null>(null);
  protected datos = vacio();
  protected readonly existente = signal<string | null>(null);
  protected readonly bloqueado = signal(false);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);
  // La contraseña temporal vive solo en este signal: no se guarda en storage ni se escribe en logs.
  protected readonly resultado = signal<ResultadoAsignacion | null>(null);

  protected readonly confirmandoRevocar = signal(false);
  protected readonly revocando = signal(false);
  protected readonly mensajeRevocar = signal<{ ok: boolean; texto: string } | null>(null);

  ngOnInit() {
    this.api.listar().subscribe({
      next: (lista) => {
        this.establecimientos.set(lista);
        // Desde «Asignar administrador» del panel del Master llega ?org=: solo se acepta si es uno de la lista.
        const pedido = Number(this.ruta.snapshot.queryParamMap.get('org'));
        if (Number.isInteger(pedido) && lista.some((e) => e.id === pedido)) this.elegir(pedido);
      },
      error: () => this.errorGeneral.set('No se pudo cargar el listado de gimnasios.')
    });
  }

  protected elegir(id: number | null) {
    this.orgId.set(id);
    this.datos = vacio();
    this.bloqueado.set(false);
    this.limpiarMensajes();
    this.resultado.set(null);
    this.confirmandoRevocar.set(false);
    this.mensajeRevocar.set(null);
  }

  protected buscar() {
    const id = this.orgId();
    if (id === null) return;
    this.limpiarMensajes();
    this.bloqueado.set(false);
    this.api.buscarAdministrador(id, this.datos.documentType, this.datos.documentNumber.trim()).subscribe({
      next: (r) => {
        if (!r.exists) {
          this.existente.set('No hay una persona con ese documento: se creará una cuenta nueva.');
          return;
        }
        this.datos.firstName = r.firstName ?? '';
        this.datos.lastName = r.lastName ?? '';
        this.datos.email = r.email ?? '';
        this.datos.birthDate = r.birthDate ?? '';
        this.bloqueado.set(true);
        this.existente.set(`Ya existe: ${r.firstName} ${r.lastName}. Se afiliará como Administrador.`);
      },
      error: (e: HttpErrorResponse) => this.mostrarError(e)
    });
  }

  /** Vuelve a habilitar los campos cuando se cambia el documento tras una búsqueda previa. */
  protected reiniciarBusqueda() {
    if (!this.bloqueado()) return;
    this.bloqueado.set(false);
    this.datos.firstName = '';
    this.datos.lastName = '';
    this.datos.email = '';
    this.datos.birthDate = '';
    this.existente.set(null);
  }

  protected asignar() {
    const id = this.orgId();
    if (id === null) return;
    this.limpiarMensajes();
    this.guardando.set(true);
    this.api.asignarAdministrador(id, this.datos).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.resultado.set(r);
        this.datos = vacio();
        this.bloqueado.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.mostrarError(e);
      }
    });
  }

  protected cerrarResultado() {
    this.resultado.set(null);
  }

  protected revocar() {
    const id = this.orgId();
    if (id === null) return;
    this.revocando.set(true);
    this.mensajeRevocar.set(null);
    this.api.revocarAdministrador(id).subscribe({
      next: () => {
        this.revocando.set(false);
        this.confirmandoRevocar.set(false);
        this.mensajeRevocar.set({ ok: true, texto: 'Administrador revocado. El gimnasio quedó sin Administrador.' });
      },
      error: (e: HttpErrorResponse) => {
        this.revocando.set(false);
        this.confirmandoRevocar.set(false);
        const { mensaje } = errorDeApi(e);
        this.mensajeRevocar.set({ ok: false, texto: mensaje });
      }
    });
  }

  private mostrarError(e: HttpErrorResponse) {
    const { campo, mensaje } = errorDeApi(e);
    if (campo) this.errores.set({ [campo]: mensaje });
    else this.errorGeneral.set(mensaje);
  }

  private limpiarMensajes() {
    this.errores.set({});
    this.errorGeneral.set(null);
    this.existente.set(null);
  }
}
