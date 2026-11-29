import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  ClientesService,
  DatosCliente,
  DetalleCliente,
  PoliticaVigente,
  EstadoMembresia,
  PaginaClientes,
  ResumenCliente,
  ResultadoCliente
} from '../core/clientes.service';
import { Eps, EpsService } from '../core/eps.service';
import { errorDeApi, TipoDocumento } from '../core/establecimientos.service';
import { Membresia, MembresiasService } from '../core/membresias.service';
import { ETIQUETA_METODO, MetodoPago } from '../core/pagos.service';
import { PersonalService } from '../core/personal.service';
import { Plan, PlanesService } from '../core/planes.service';

const MEMBRESIA: Record<EstadoMembresia, string> = {
  active: 'Vigente',
  suspended: 'Suspendida',
  scheduled: 'Programada',
  expired: 'Vencida',
  cancelled: 'Cancelada'
};

const ZONA = 'America/Bogota';
const DIA_MS = 86_400_000;
/** Días para el vencimiento a partir de los cuales una membresía vigente se marca «Por vencer». */
const DIAS_POR_VENCER = 7;

interface Formulario {
  documentType: TipoDocumento;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  phone: string;
  epsId: number | null;
  contactoNombre: string;
  contactoParentesco: string;
  contactoTelefono: string;
  healthConsent: boolean;
  privacyAccepted: boolean;
  planId: number | null;
  metodo: MetodoPago;
  pagoAhora: boolean;
}

interface Renovacion {
  cliente: ResumenCliente;
  membresia: Membresia | null;
  planId: number | null;
  metodo: MetodoPago;
  pagoAhora: boolean;
}

type Paso = 1 | 2 | 3;

function vacio(): Formulario {
  return {
    documentType: 'CC',
    documentNumber: '',
    firstName: '',
    lastName: '',
    birthDate: '',
    email: '',
    phone: '',
    epsId: null,
    contactoNombre: '',
    contactoParentesco: '',
    contactoTelefono: '',
    healthConsent: false,
    privacyAccepted: false,
    planId: null,
    metodo: 'cash',
    pagoAhora: true
  };
}

function aMs(fecha: string): number {
  const [a, m, d] = fecha.slice(0, 10).split('-').map(Number);
  return Date.UTC(a, m - 1, d);
}

/**
 * 400 o 409 con {field, message}: el error va junto a su campo. Hoy POST /clients responde sus 409 solo con
 * message (sin field); si el API lo agrega, ya queda cubierto.
 */
function errorConCampo(e: HttpErrorResponse): { campo: string | null; mensaje: string } {
  const cuerpo = e.error as { field?: string; message?: string } | null;
  if (e.status === 409 && cuerpo?.field) return { campo: cuerpo.field, mensaje: cuerpo.message ?? 'Dato repetido' };
  return errorDeApi(e);
}

const CAMPOS_PASO_1 = ['documentType', 'documentNumber'];
const TAMANO_PAGINA = 20;

/**
 * Clientes y afiliación (mockup 17): listado con búsqueda en el servidor y un panel lateral para afiliar en tres
 * pasos (buscar, afiliación, plan y pago), renovar o ver el detalle. EPS y contacto de emergencia son obligatorios
 * (RN-25). Afiliar y contratar son dos llamadas: si la contratación falla, el cliente ya quedó afiliado y se puede
 * reintentar.
 */
@Component({
  selector: 'app-clientes',
  imports: [FormsModule, RouterLink],
  styles: `
    .cuerpo {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--espacio-3);
      align-items: start;
    }
    .cuerpo.con-panel {
      grid-template-columns: minmax(0, 1fr) minmax(320px, 380px);
    }
    .panel {
      display: grid;
      gap: var(--espacio-3);
      min-width: 0;
    }
    .panel-cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-2);
    }
    .panel-cabecera h2 {
      margin: 0;
    }
    .rejilla {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
      gap: var(--espacio-3);
    }
    .busqueda {
      display: flex;
      gap: var(--espacio-2);
      align-items: end;
      flex-wrap: wrap;
      margin-bottom: var(--espacio-3);
    }
    .busqueda .nf-campo:first-child {
      flex: 1 1 260px;
    }
    .acciones {
      display: flex;
      gap: var(--espacio-2);
      align-items: center;
      flex-wrap: wrap;
    }
    .pasos {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .pasos li {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-2);
      min-height: 32px;
      padding: 0 var(--espacio-12) 0 var(--espacio-1);
      font-size: 0.875rem;
      font-weight: 600;
      color: var(--texto-suave);
      border: 1px solid var(--borde);
      border-radius: 999px;
    }
    .pasos .num {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      font-size: 0.8125rem;
      border: 1px solid var(--borde);
      border-radius: 50%;
    }
    .pasos li[aria-current='step'] {
      color: var(--texto);
      border-color: var(--texto);
    }
    .pasos li[aria-current='step'] .num,
    .pasos li.hecho .num {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .pasos li.hecho {
      color: var(--texto);
    }
    .temporal code {
      display: inline-block;
      padding: var(--espacio-2) var(--espacio-3);
      font-size: 1.125rem;
      background: color-mix(in srgb, var(--texto) 8%, var(--superficie));
      border-radius: var(--radio);
      user-select: all;
    }
    .verificacion {
      display: grid;
      gap: var(--espacio-2);
      padding: var(--espacio-3);
      background: var(--fondo);
      border: 1px dashed var(--borde);
      border-radius: var(--radio);
    }
    .casilla {
      display: flex;
      gap: var(--espacio-2);
      align-items: flex-start;
      min-height: 24px;
      font-size: 0.9rem;
    }
    .casilla input {
      flex: none;
      width: 20px;
      height: 20px;
      margin-top: 2px;
    }
    .politica {
      max-height: 9rem;
      overflow-y: auto;
      padding: var(--espacio-3);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
      white-space: pre-wrap;
      font-size: 0.875rem;
      line-height: 1.5;
    }
    fieldset {
      display: grid;
      gap: var(--espacio-12);
      margin: 0;
      padding: var(--espacio-3);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    legend {
      padding: 0 var(--espacio-2);
      font-weight: 600;
      font-size: 0.875rem;
      color: var(--texto-suave);
    }
    .contrasena {
      display: inline-block;
      padding: var(--espacio-2) var(--espacio-3);
      font-size: 1.125rem;
      background: var(--fondo);
      border: 1px solid var(--borde);
      border-radius: var(--radio);
    }
    .persona {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .persona strong,
    .persona .nf-ayuda {
      display: block;
    }
    .nombre-celda {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .nombre-celda strong,
    .nombre-celda .nf-ayuda {
      display: block;
    }
    .pago {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      border: 0;
      padding: 0;
    }
    .pago label {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-2);
      min-height: 44px;
      padding: 0 var(--espacio-3);
      font-weight: 600;
      border: 1px solid var(--borde);
      border-radius: 999px;
      cursor: pointer;
    }
    .pago label:has(input:checked) {
      color: var(--sobre-acento);
      background: var(--acento);
      border-color: var(--acento);
    }
    .pago label:has(input:focus-visible) {
      outline: 2px solid var(--texto);
      outline-offset: 2px;
    }
    .paginacion {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-2);
      align-items: center;
      justify-content: space-between;
      margin-top: var(--espacio-3);
    }
    dl {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: var(--espacio-3);
      margin: 0;
    }
    dt {
      font-size: 0.8125rem;
      color: var(--texto-suave);
      font-weight: 600;
    }
    dd {
      margin: 2px 0 0;
    }
    .cuerpo.con-panel .col-afil {
      display: none;
    }
    .vence {
      display: block;
      margin-top: 2px;
    }
    caption {
      position: absolute;
      left: -9999px;
    }
    ul.contactos {
      margin: var(--espacio-2) 0 0;
      padding-left: var(--espacio-4);
    }
    @media (max-width: 1100px) {
      .cuerpo.con-panel {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Clientes</h1>
        <button type="button" class="nf-boton" (click)="nuevo()">Afiliar cliente</button>
      </div>

      @if (resultado(); as r) {
        <section class="nf-tarjeta" role="status" aria-label="Resultado del registro">
          @if (r.temporaryPassword) {
            <h2>Cliente registrado</h2>
            <p>Entrega esta contraseña temporal al cliente. Se muestra una sola vez:</p>
            <p>
              <code class="contrasena">{{ r.temporaryPassword }}</code>
            </p>
            <button type="button" class="nf-boton" (click)="cerrarResultado()">Ya la copié</button>
          } @else {
            <h2>Afiliación registrada</h2>
            <p>{{ r.firstName }} {{ r.lastName }} ya tenía cuenta y ahora tiene afiliación en este gimnasio.</p>
            <button type="button" class="nf-boton" (click)="cerrarResultado()">Cerrar</button>
          }
          @if (planContratado()) {
            <p class="nf-ayuda">Plan contratado: {{ planContratado() }}.</p>
          }
        </section>
      }

      @if (errorDetalle()) {
        <p class="nf-alerta" role="alert">{{ errorDetalle() }}</p>
      }

      <div class="cuerpo" [class.con-panel]="hayPanel()">
        <section class="nf-tarjeta" aria-label="Listado de clientes">
          <form class="busqueda" (ngSubmit)="buscar()" role="search">
            <div class="nf-campo">
              <label for="q">Buscar por nombre o documento</label>
              <input id="q" class="nf-entrada" name="q" type="search" [(ngModel)]="q" />
            </div>
            <div class="nf-campo">
              <label for="estado">Afiliación</label>
              <select id="estado" class="nf-entrada" name="estado" [(ngModel)]="estado">
                <option value="todos">Todas</option>
                <option value="activos">Activas</option>
                <option value="inactivos">Inactivas</option>
              </select>
            </div>
            <button type="submit" class="nf-boton">Buscar</button>
          </form>

          @if (error()) {
            <p class="nf-alerta" role="alert">{{ error() }}</p>
          }
          @if (cargando()) {
            <p class="nf-ayuda" role="status">Cargando…</p>
          } @else if (pagina(); as p) {
            @if (p.content.length === 0) {
              <p class="nf-vacio">No hay clientes que coincidan con la búsqueda.</p>
              <p class="nf-ayuda aviso-registro">
                ¿Se registró sola? Usa
                <button type="button" class="nf-boton-sec" (click)="nuevo()">Afiliar cliente</button>
                para sumarla a este gimnasio.
              </p>
            } @else {
              <div class="nf-tabla-envoltorio">
                <table class="nf-tabla">
                  <caption>
                    Clientes del gimnasio
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Cliente</th>
                      <th scope="col" class="col-afil">Afiliación</th>
                      <th scope="col">Membresía</th>
                      <th scope="col"><span class="nf-ayuda">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (c of p.content; track c.memberId) {
                      <tr>
                        <td>
                          <span class="nombre-celda">
                            <span class="nf-avatar" aria-hidden="true">{{ iniciales(c) }}</span>
                            <span>
                              <strong>{{ c.firstName }} {{ c.lastName }}</strong>
                              <span class="nf-ayuda">{{ c.documentType }} {{ c.documentNumber }}</span>
                            </span>
                          </span>
                        </td>
                        <td class="col-afil">
                          <span class="nf-insignia" [class.ok]="c.active" [class.alerta]="!c.active">{{
                            c.active ? 'Activa' : 'Inactiva'
                          }}</span>
                        </td>
                        <td>
                          @if (c.membershipStatus; as s) {
                            @if (porVencer(c)) {
                              <span class="nf-insignia aviso">Por vencer</span>
                            } @else {
                              <span class="nf-insignia" [class.exito]="s === 'active'" [class.alerta]="s === 'expired'">{{
                                etiquetaMembresia(s)
                              }}</span>
                            }
                            @if (c.membershipEndDate) {
                              <span class="nf-ayuda vence">Vence {{ fecha(c.membershipEndDate) }}</span>
                            }
                          } @else {
                            <span class="nf-insignia">Sin plan</span>
                          }
                        </td>
                        <td class="nf-acciones-celda">
                          @if (puedeRenovar(c)) {
                            <button type="button" class="nf-boton-sec renovar" (click)="abrirRenovacion(c)">
                              {{ c.membershipStatus ? 'Renovar' : 'Contratar' }}
                            </button>
                          }
                          <button type="button" class="nf-boton-sec ver" (click)="ver(c.memberId)">Ver</button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <div class="paginacion">
                <span class="nf-ayuda"
                  >{{ p.totalElements }} {{ p.totalElements === 1 ? 'cliente' : 'clientes' }} · página {{ p.page + 1 }} de {{ p.totalPages }}</span
                >
                <span class="acciones">
                  <button type="button" class="nf-boton-sec anterior" [disabled]="p.page === 0" (click)="irA(p.page - 1)">
                    Anterior
                  </button>
                  <button
                    type="button"
                    class="nf-boton-sec siguiente"
                    [disabled]="p.page + 1 >= p.totalPages"
                    (click)="irA(p.page + 1)"
                  >
                    Siguiente
                  </button>
                </span>
              </div>
            }
          }
        </section>

        @if (formulario(); as f) {
          <aside class="nf-tarjeta panel" aria-labelledby="titulo-registro">
            <div class="panel-cabecera">
              <h2 id="titulo-registro">Afiliar cliente</h2>
              <button type="button" class="nf-boton-sec" aria-label="Cerrar" (click)="cancelar()">✕</button>
            </div>
            <ol class="pasos" aria-label="Pasos de la afiliación">
              @for (p of pasos; track p.n) {
                <li [attr.aria-current]="paso() === p.n ? 'step' : null" [class.hecho]="paso() > p.n">
                  <span class="num" aria-hidden="true">{{ paso() > p.n ? '✓' : p.n }}</span>
                  {{ p.titulo }}
                </li>
              }
            </ol>
            <form class="panel" (ngSubmit)="enviar()" novalidate>
              @if (paso() === 1) {
                <div class="rejilla">
                  <div class="nf-campo">
                    <label for="documentType">Tipo de documento</label>
                    <select id="documentType" class="nf-entrada" name="documentType" [(ngModel)]="f.documentType">
                      <option value="CC">Cédula de ciudadanía (CC)</option>
                      <option value="CE">Cédula de extranjería (CE)</option>
                      <option value="PPT">Permiso por protección temporal (PPT)</option>
                      <option value="PA">Pasaporte (PA)</option>
                    </select>
                    @if (errores()['documentType']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['documentType'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="documentNumber">Número de documento</label>
                    <input id="documentNumber" class="nf-entrada" name="documentNumber" [(ngModel)]="f.documentNumber" />
                    @if (errores()['documentNumber']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['documentNumber'] }}</p>
                    }
                  </div>
                </div>

                <div class="verificacion">
                  <strong>¿La persona ya existe?</strong>
                  <p class="nf-ayuda">
                    Si ya tiene cuenta, se afilia a este gimnasio con su correo actual. Confirma antes de buscar.
                  </p>
                  <label class="casilla">
                    <input type="checkbox" name="documentoVerificado" [(ngModel)]="documentoVerificado" />
                    Verifiqué el documento de identidad
                  </label>
                  <label class="casilla">
                    <input type="checkbox" name="personaPresente" [(ngModel)]="personaPresente" />
                    La persona está presente
                  </label>
                  <div class="acciones">
                    <button
                      type="button"
                      class="nf-boton-sec"
                      [disabled]="buscandoPersona() || !documentoVerificado || !personaPresente || !f.documentNumber.trim()"
                      (click)="buscarPersona()"
                    >
                      Buscar por documento
                    </button>
                  </div>
                  @if (personaEncontrada(); as p) {
                    <p role="status">
                      <span class="nf-insignia exito">Encontrado</span>
                      Ya existe: {{ p.firstName }} {{ p.lastName }}. Se afiliará a este gimnasio (el correo debe
                      coincidir).
                    </p>
                  }
                  @if (personaNueva()) {
                    <p role="status">No existe: se creará una cuenta nueva.</p>
                  }
                  @if (errorBusqueda()) {
                    <p class="nf-error-campo" role="alert">{{ errorBusqueda() }}</p>
                  }
                </div>
              }

              @if (paso() === 2) {
                <div class="rejilla">
                  <div class="nf-campo">
                    <label for="firstName">Nombre</label>
                    <input id="firstName" class="nf-entrada" name="firstName" [(ngModel)]="f.firstName" />
                    @if (errores()['firstName']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['firstName'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="lastName">Apellido</label>
                    <input id="lastName" class="nf-entrada" name="lastName" [(ngModel)]="f.lastName" />
                    @if (errores()['lastName']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['lastName'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="birthDate">Fecha de nacimiento</label>
                    <input id="birthDate" class="nf-entrada" name="birthDate" type="date" [(ngModel)]="f.birthDate" />
                    @if (errores()['birthDate']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['birthDate'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="email">Correo</label>
                    <input id="email" class="nf-entrada" name="email" type="email" [(ngModel)]="f.email" />
                    @if (errores()['email']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['email'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="phone">Teléfono</label>
                    <input id="phone" class="nf-entrada" name="phone" type="tel" [(ngModel)]="f.phone" />
                    @if (errores()['phone']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['phone'] }}</p>
                    }
                  </div>
                  <div class="nf-campo">
                    <label for="epsId">EPS</label>
                    <select id="epsId" class="nf-entrada" name="epsId" [(ngModel)]="f.epsId">
                      <option [ngValue]="null">Selecciona una EPS</option>
                      @for (e of eps(); track e.id) {
                        <option [ngValue]="e.id">{{ e.name }}</option>
                      }
                    </select>
                    @if (errores()['epsId']) {
                      <p class="nf-error-campo" role="alert">{{ errores()['epsId'] }}</p>
                    }
                  </div>
                </div>

                <fieldset>
                  <legend>Contacto de emergencia (obligatorio)</legend>
                  <div class="rejilla">
                    <div class="nf-campo">
                      <label for="contactoNombre">Nombre completo</label>
                      <input id="contactoNombre" class="nf-entrada" name="contactoNombre" [(ngModel)]="f.contactoNombre" />
                    </div>
                    <div class="nf-campo">
                      <label for="contactoParentesco">Parentesco</label>
                      <input
                        id="contactoParentesco"
                        class="nf-entrada"
                        name="contactoParentesco"
                        [(ngModel)]="f.contactoParentesco"
                      />
                    </div>
                    <div class="nf-campo">
                      <label for="contactoTelefono">Teléfono</label>
                      <input
                        id="contactoTelefono"
                        class="nf-entrada"
                        name="contactoTelefono"
                        type="tel"
                        [(ngModel)]="f.contactoTelefono"
                      />
                    </div>
                  </div>
                  @if (errores()['emergencyContact']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['emergencyContact'] }}</p>
                  }
                </fieldset>

                <fieldset>
                  <legend>Autorizaciones</legend>
                  @if (politica(); as politicaVigente) {
                    <p class="nf-ayuda">
                      Política de Tratamiento de Datos Personales · versión {{ politicaVigente.version }} ·
                      {{ fecha(politicaVigente.effectiveDate) }} ·
                      @if (politicaVigente.status === 'borrador') {
                        borrador, no vigente
                      } @else {
                        {{ politicaVigente.status }}
                      }
                    </p>
                    <div class="politica" tabindex="0" aria-label="Texto de la política de datos personales">{{ textoLegible(politicaVigente.privacyText) }}</div>
                    <div class="politica" tabindex="0" aria-label="Texto de la autorización de datos de salud">{{ textoLegible(politicaVigente.healthText) }}</div>
                  }
                  @if (errorPolitica()) {
                    <p class="nf-error-campo" role="alert">{{ errorPolitica() }}</p>
                  }
                  <label class="casilla">
                    <input type="checkbox" name="healthConsent" [(ngModel)]="f.healthConsent" />
                    El cliente autoriza expresamente el tratamiento de sus datos de salud (EPS y contactos de emergencia).
                  </label>
                  @if (errores()['healthConsent']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['healthConsent'] }}</p>
                  }
                  <label class="casilla">
                    <input type="checkbox" name="privacyAccepted" [(ngModel)]="f.privacyAccepted" />
                    El cliente aceptó la política de tratamiento de datos personales.
                  </label>
                  @if (errores()['privacyAccepted']) {
                    <p class="nf-error-campo" role="alert">{{ errores()['privacyAccepted'] }}</p>
                  }
                </fieldset>
              }

              @if (paso() === 3) {
                <p class="persona">
                  <span class="nf-avatar" aria-hidden="true">{{ f.firstName.charAt(0) }}{{ f.lastName.charAt(0) }}</span>
                  <span>
                    <strong>{{ f.firstName }} {{ f.lastName }}</strong>
                    <span class="nf-ayuda">{{ f.documentType }} {{ f.documentNumber }}</span>
                  </span>
                </p>
                <div class="rejilla">
                  <div class="nf-campo">
                    <label for="planId">Plan</label>
                    <select id="planId" class="nf-entrada" name="planId" [(ngModel)]="f.planId">
                      <option [ngValue]="null">Sin plan por ahora</option>
                      @for (pl of planes(); track pl.id) {
                        <option [ngValue]="pl.id">{{ pl.name }} · {{ precio(pl.price) }}</option>
                      }
                    </select>
                  </div>
                  <div class="nf-campo">
                    <label for="metodo">Método de pago</label>
                    <select id="metodo" class="nf-entrada" name="metodo" [(ngModel)]="f.metodo" [disabled]="f.planId === null">
                      @for (m of metodos; track m.valor) {
                        <option [value]="m.valor">{{ m.etiqueta }}</option>
                      }
                    </select>
                  </div>
                </div>
                @if (errorPlanes()) {
                  <p class="nf-error-campo" role="alert">{{ errorPlanes() }}</p>
                } @else if (planes().length === 0) {
                  <p class="nf-ayuda">El gimnasio aún no tiene planes activos: se afiliará sin plan.</p>
                }
                <fieldset class="pago" [disabled]="f.planId === null">
                  <legend>Estado del pago</legend>
                  <label>
                    <input type="radio" name="pagoAhora" [value]="true" [(ngModel)]="f.pagoAhora" />
                    Pagado ahora
                  </label>
                  <label>
                    <input type="radio" name="pagoAhora" [value]="false" [(ngModel)]="f.pagoAhora" />
                    Pago pendiente
                  </label>
                </fieldset>
                @if (errores()['planId']) {
                  <p class="nf-error-campo" role="alert">{{ errores()['planId'] }}</p>
                }
                @if (creado(); as c) {
                  <div class="nf-alerta" role="alert">
                    <p>
                      {{ f.firstName }} ya tiene afiliación, pero no se pudo contratar el plan: {{ errorContrato() }}
                    </p>
                    @if (c.temporaryPassword) {
                      <p>
                        Contraseña temporal (se muestra una sola vez):
                        <code class="contrasena">{{ c.temporaryPassword }}</code>
                      </p>
                    }
                  </div>
                }
              }

              @if (errorGeneral()) {
                <p class="nf-alerta" role="alert">{{ errorGeneral() }}</p>
              }
              <div class="acciones">
                @if (paso() > 1 && !creado()) {
                  <button type="button" class="nf-boton-sec" (click)="atras()">Atrás</button>
                }
                @if (paso() < 3) {
                  <button type="submit" class="nf-boton" [disabled]="paso() === 2 && errorPolitica() !== null">Continuar</button>
                } @else if (creado()) {
                  <button type="submit" class="nf-boton" [disabled]="guardando()">
                    {{ guardando() ? 'Contratando…' : 'Reintentar contratación' }}
                  </button>
                  <button type="button" class="nf-boton-sec" (click)="terminarSinPlan()">Terminar sin plan</button>
                } @else {
                  <button type="submit" class="nf-boton" [disabled]="guardando()">
                    {{ guardando() ? 'Guardando…' : f.planId === null ? 'Afiliar' : 'Afiliar y contratar' }}
                  </button>
                }
                <button type="button" class="nf-boton-sec" (click)="cancelar()">Cancelar</button>
              </div>
            </form>
          </aside>
        } @else if (renovacion(); as r) {
          <aside class="nf-tarjeta panel" aria-labelledby="titulo-renovar">
            <div class="panel-cabecera">
              <h2 id="titulo-renovar">{{ r.membresia ? 'Renovar membresía' : 'Contratar plan' }}</h2>
              <button type="button" class="nf-boton-sec" aria-label="Cerrar" (click)="cerrarRenovacion()">✕</button>
            </div>
            <p class="persona">
              <span class="nf-avatar" aria-hidden="true">{{ iniciales(r.cliente) }}</span>
              <span>
                <strong>{{ r.cliente.firstName }} {{ r.cliente.lastName }}</strong>
                <span class="nf-ayuda">{{ r.cliente.documentType }} {{ r.cliente.documentNumber }}</span>
              </span>
            </p>
            @if (cargandoRenovacion()) {
              <p class="nf-ayuda" role="status">Consultando membresía…</p>
            } @else {
              <form class="panel" (ngSubmit)="renovar()" novalidate>
                <div class="rejilla">
                  <div class="nf-campo">
                    <label for="renovarPlan">Plan</label>
                    <select id="renovarPlan" class="nf-entrada" name="renovarPlan" [(ngModel)]="r.planId">
                      @if (r.membresia) {
                        <option [ngValue]="null">Mismo plan ({{ r.membresia.planName }})</option>
                      } @else {
                        <option [ngValue]="null">Selecciona un plan</option>
                      }
                      @for (pl of planes(); track pl.id) {
                        <option [ngValue]="pl.id">{{ pl.name }} · {{ precio(pl.price) }}</option>
                      }
                    </select>
                  </div>
                  <div class="nf-campo">
                    <label for="renovarMetodo">Método de pago</label>
                    <select id="renovarMetodo" class="nf-entrada" name="renovarMetodo" [(ngModel)]="r.metodo">
                      @for (m of metodos; track m.valor) {
                        <option [value]="m.valor">{{ m.etiqueta }}</option>
                      }
                    </select>
                  </div>
                </div>
                <fieldset class="pago">
                  <legend>Estado del pago</legend>
                  <label>
                    <input type="radio" name="renovarPago" [value]="true" [(ngModel)]="r.pagoAhora" />
                    Pagado ahora
                  </label>
                  <label>
                    <input type="radio" name="renovarPago" [value]="false" [(ngModel)]="r.pagoAhora" />
                    Pago pendiente
                  </label>
                </fieldset>
                @if (errorRenovar()) {
                  <p class="nf-alerta" role="alert">{{ errorRenovar() }}</p>
                }
                <div class="acciones">
                  <button type="submit" class="nf-boton" [disabled]="renovando()">
                    {{ renovando() ? 'Guardando…' : r.membresia ? 'Renovar' : 'Contratar' }}
                  </button>
                  <button type="button" class="nf-boton-sec" (click)="cerrarRenovacion()">Cancelar</button>
                </div>
              </form>
            }
          </aside>
        } @else if (detalle(); as d) {
          <aside class="nf-tarjeta panel" aria-labelledby="titulo-detalle">
            <div class="panel-cabecera">
              <h2 id="titulo-detalle">{{ d.firstName }} {{ d.lastName }}</h2>
              <button type="button" class="nf-boton-sec" (click)="cerrarDetalle()">Cerrar</button>
            </div>
            <dl>
              <div>
                <dt>Documento</dt>
                <dd>{{ d.documentType }} {{ d.documentNumber }}</dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>{{ d.email }}</dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>{{ d.phone ?? '—' }}</dd>
              </div>
              <div>
                <dt>Fecha de nacimiento</dt>
                <dd>{{ fecha(d.birthDate) }}</dd>
              </div>
              <div>
                <dt>Afiliación</dt>
                <dd>{{ d.active ? 'Activa' : 'Inactiva' }} · desde {{ fecha(d.joinedAt) }}</dd>
              </div>
              <div>
                <dt>Membresía</dt>
                <dd>
                  @if (d.membership; as m) {
                    {{ etiquetaMembresia(m.status) }}{{ m.planName ? ' · ' + m.planName : '' }} ·
                    {{ fecha(m.startDate) }} a {{ fecha(m.endDate) }}
                  } @else {
                    Sin membresía
                  }
                </dd>
              </div>
              <div>
                <dt>EPS</dt>
                <dd>{{ d.epsName ?? '—' }}</dd>
              </div>
              <div>
                <dt>Autorizó datos personales</dt>
                <dd>{{ textoAceptacion(d.privacyPolicyVersion, d.privacyAcceptedAt) }}</dd>
              </div>
              <div>
                <dt>Autorizó datos de salud</dt>
                <dd>{{ textoAceptacion(d.healthConsentVersion, d.healthConsentAt) }}</dd>
              </div>
              <div>
                <dt>Contactos de emergencia</dt>
                <dd>
                  <ul class="contactos">
                    @for (c of d.emergencyContacts; track c.id) {
                      <li>{{ c.fullName }} ({{ c.relationship }}) · {{ c.phone }}{{ c.primary ? ' · principal' : '' }}</li>
                    }
                  </ul>
                </dd>
              </div>
            </dl>
            <p class="nf-ayuda">Ver la EPS y los contactos de emergencia queda registrado en auditoría.</p>
            <p>
              <a class="nf-boton-sec" routerLink="/alumnos" [queryParams]="{ cliente: d.memberId, q: d.documentNumber }">Asignar entrenador</a>
            </p>
            @if (claveTemporal(); as t) {
              <div class="temporal" role="status">
                <p>Contraseña temporal de {{ d.firstName }} {{ d.lastName }} (se muestra una sola vez):</p>
                <p>
                  <code>{{ t }}</code>
                </p>
                <button type="button" class="nf-boton-sec" (click)="claveTemporal.set(null)">Ya la copié</button>
              </div>
            }
            @if (d.userId) {
              <div class="acciones" aria-label="Contraseña de la cuenta">
                @if (confirmandoClave()) {
                  <button type="button" class="confirmar-clave nf-boton-sec nf-boton-peligro" (click)="darClave(d)">
                    Sí, cerrar sus sesiones y crear la clave
                  </button>
                  <button type="button" class="nf-boton-sec" (click)="confirmandoClave.set(false)">No</button>
                } @else {
                  <button type="button" class="clave nf-boton-sec" (click)="confirmandoClave.set(true)">
                    Dar contraseña temporal
                  </button>
                }
              </div>
              @if (errorClave()) {
                <p class="nf-alerta" role="alert">{{ errorClave() }}</p>
              }
            }
          </aside>
        }
      </div>
    </section>
  `
})
export class ClientesComponent implements OnInit {
  private readonly api = inject(ClientesService);
  private readonly epsApi = inject(EpsService);
  private readonly planesApi = inject(PlanesService);
  private readonly membresiasApi = inject(MembresiasService);
  private readonly personalApi = inject(PersonalService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly pasos = [
    { n: 1 as Paso, titulo: 'Buscar' },
    { n: 2 as Paso, titulo: 'Afiliación' },
    { n: 3 as Paso, titulo: 'Plan y pago' }
  ];
  protected readonly metodos = (Object.keys(ETIQUETA_METODO) as MetodoPago[]).map((valor) => ({
    valor,
    etiqueta: ETIQUETA_METODO[valor]
  }));

  protected q = '';
  protected estado: 'todos' | 'activos' | 'inactivos' = 'todos';
  protected documentoVerificado = false;
  protected personaPresente = false;

  protected readonly pagina = signal<PaginaClientes | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly detalle = signal<DetalleCliente | null>(null);
  protected readonly errorDetalle = signal<string | null>(null);

  protected readonly politica = signal<PoliticaVigente | null>(null);
  protected readonly errorPolitica = signal<string | null>(null);

  protected readonly eps = signal<Eps[]>([]);
  protected readonly planes = signal<Plan[]>([]);
  protected readonly errorPlanes = signal<string | null>(null);
  protected readonly formulario = signal<Formulario | null>(null);
  protected readonly paso = signal<Paso>(1);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly guardando = signal(false);
  // La contraseña temporal vive solo en este signal: no se guarda en storage ni se escribe en logs.
  protected readonly resultado = signal<ResultadoCliente | null>(null);
  protected readonly planContratado = signal<string | null>(null);
  /** Cliente ya creado cuando la contratación falló: reintentar no vuelve a llamar a POST /clients. */
  protected readonly creado = signal<ResultadoCliente | null>(null);
  protected readonly errorContrato = signal<string | null>(null);

  protected readonly buscandoPersona = signal(false);
  protected readonly personaEncontrada = signal<{ firstName: string; lastName: string } | null>(null);
  protected readonly personaNueva = signal(false);
  protected readonly errorBusqueda = signal<string | null>(null);

  protected readonly renovacion = signal<Renovacion | null>(null);
  protected readonly cargandoRenovacion = signal(false);
  protected readonly renovando = signal(false);
  protected readonly errorRenovar = signal<string | null>(null);

  protected readonly claveTemporal = signal<string | null>(null);
  protected readonly confirmandoClave = signal(false);
  protected readonly errorClave = signal<string | null>(null);

  protected readonly hayPanel = computed(() => !!this.formulario() || !!this.renovacion() || !!this.detalle());

  private paginaActual = 0;
  private readonly hoy = new Date().toLocaleDateString('en-CA', { timeZone: ZONA });
  // Filtros de la última búsqueda: la paginación no debe depender de lo que se esté escribiendo.
  private filtro: { q: string; active?: boolean } = { q: '' };

  ngOnInit() {
    this.cargar();
    // Recepción → «Afiliar cliente» llega con ?afiliar=1 y abre el panel directamente (H01).
    if (this.ruta.snapshot.queryParamMap.get('afiliar') === '1') this.nuevo();
  }

  /** El texto legal llega en markdown: quita los marcadores (##, **) para leerlo como texto plano. */
  protected textoLegible(texto: string): string {
    return texto
      .replace(/^\s{0,3}#{1,6}\s*/gm, '')
      .replace(/\*\*([\s\S]+?)\*\*/g, '$1')
      .replace(/__([\s\S]+?)__/g, '$1');
  }

  /** POST /auth/users/{userId}/password-reset: la clave se muestra una sola vez (G01). */
  protected darClave(d: DetalleCliente) {
    if (!d.userId) return;
    this.errorClave.set(null);
    this.confirmandoClave.set(false);
    this.personalApi.restablecerContrasena(d.userId).subscribe({
      next: (r) => this.claveTemporal.set(r.temporaryPassword),
      error: (e: HttpErrorResponse) => this.errorClave.set(errorDeApi(e).mensaje)
    });
  }

  protected etiquetaMembresia(estado: EstadoMembresia): string {
    return MEMBRESIA[estado] ?? estado;
  }

  protected iniciales(c: ResumenCliente): string {
    return `${c.firstName.charAt(0)}${c.lastName.charAt(0)}`.toUpperCase();
  }

  protected precio(valor: number): string {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(valor);
  }

  /** Vigente que vence en {@link DIAS_POR_VENCER} días o menos. */
  protected porVencer(c: ResumenCliente): boolean {
    if (c.membershipStatus !== 'active' || !c.membershipEndDate) return false;
    return (aMs(c.membershipEndDate) - aMs(this.hoy)) / DIA_MS <= DIAS_POR_VENCER;
  }

  /** Renovar o contratar: sin plan, vencida o por vencer. Suspendidas y canceladas las resuelve el Administrador. */
  protected puedeRenovar(c: ResumenCliente): boolean {
    return c.active && (c.membershipStatus === null || c.membershipStatus === 'expired' || this.porVencer(c));
  }

  /** "2026-11-04" o "2026-11-04T12:00:00Z" → "04/11/2026" (sin pasar por la zona horaria del navegador). */
  protected fecha(valor: string): string {
    const [anio, mes, dia] = valor.slice(0, 10).split('-');
    return anio && mes && dia ? `${dia}/${mes}/${anio}` : valor;
  }

  protected buscar() {
    this.filtro = {
      q: this.q,
      active: this.estado === 'todos' ? undefined : this.estado === 'activos'
    };
    this.paginaActual = 0;
    this.cargar();
  }

  protected irA(pagina: number) {
    this.paginaActual = Math.max(pagina, 0);
    this.cargar();
  }

  protected ver(memberId: number) {
    this.errorDetalle.set(null);
    this.api.detalle(memberId).subscribe({
      next: (d) => {
        this.formulario.set(null);
        this.renovacion.set(null);
        this.claveTemporal.set(null);
        this.confirmandoClave.set(false);
        this.errorClave.set(null);
        this.detalle.set(d);
      },
      error: (e: HttpErrorResponse) => {
        this.detalle.set(null);
        this.errorDetalle.set(errorDeApi(e).mensaje);
      }
    });
  }

  protected cerrarDetalle() {
    this.claveTemporal.set(null);
    this.detalle.set(null);
  }

  protected nuevo() {
    this.errores.set({});
    this.errorGeneral.set(null);
    this.errorContrato.set(null);
    this.creado.set(null);
    this.detalle.set(null);
    this.renovacion.set(null);
    this.limpiarVerificacion();
    this.paso.set(1);
    this.formulario.set(vacio());
    this.epsApi.listar().subscribe({
      next: (lista) => this.eps.set(lista),
      error: () => this.errorGeneral.set('No se pudo cargar el catálogo de EPS.')
    });
    this.cargarPlanes();
    this.cargarPolitica();
  }

  private cargarPlanes() {
    this.errorPlanes.set(null);
    this.planesApi.listar().subscribe({
      next: (lista) => this.planes.set(lista.filter((p) => p.active)),
      error: (e: HttpErrorResponse) => this.errorPlanes.set(errorDeApi(e).mensaje)
    });
  }

  private cargarPolitica() {
    this.politica.set(null);
    this.errorPolitica.set(null);
    this.api.politica().subscribe({
      next: (politica) => this.politica.set(politica),
      error: () =>
        this.errorPolitica.set('No se pudo cargar la política vigente. Revisa tu conexión e inténtalo de nuevo.')
    });
  }

  /** "Aceptó la política (versión X) el DD/MM/AAAA" o el texto de versión no registrada (NEX-115). */
  protected textoAceptacion(version: string | null, fechaAceptacion: string | null): string {
    if (!version) {
      return 'versión no registrada (anterior a NEX-115)';
    }
    const fechaTexto = fechaAceptacion ? this.fecha(fechaAceptacion) : 'sin fecha registrada';
    return `Aceptó la política (versión ${version}) el ${fechaTexto}`;
  }

  protected cancelar() {
    this.formulario.set(null);
    this.creado.set(null);
  }

  protected cerrarResultado() {
    this.resultado.set(null);
    this.planContratado.set(null);
  }

  protected buscarPersona() {
    const f = this.formulario();
    if (!f) return;
    this.limpiarVerificacion(false);
    this.buscandoPersona.set(true);
    this.api.buscarPersona(f.documentType, f.documentNumber.trim()).subscribe({
      next: (persona) => {
        this.buscandoPersona.set(false);
        this.personaEncontrada.set(persona);
        // Precarga solo lo que el API devuelve (nombre y apellido), sin pisar lo que ya se escribió.
        if (!f.firstName.trim()) f.firstName = persona.firstName;
        if (!f.lastName.trim()) f.lastName = persona.lastName;
      },
      error: (e: HttpErrorResponse) => {
        this.buscandoPersona.set(false);
        if (e.status === 404) this.personaNueva.set(true);
        else this.errorBusqueda.set(errorDeApi(e).mensaje);
      }
    });
  }

  // ---- pasos --------------------------------------------------------------------------------

  protected enviar() {
    if (this.paso() < 3) this.continuar();
    else this.guardar();
  }

  protected atras() {
    this.errores.set({});
    this.errorGeneral.set(null);
    this.paso.update((p) => (p > 1 ? ((p - 1) as Paso) : p));
  }

  protected continuar() {
    const f = this.formulario();
    if (!f) return;
    this.errorGeneral.set(null);
    const faltan = this.paso() === 1 ? this.faltantesPaso1(f) : this.faltantesPaso2(f);
    this.errores.set(faltan);
    if (Object.keys(faltan).length === 0) this.paso.update((p) => (p < 3 ? ((p + 1) as Paso) : p));
  }

  private faltantesPaso1(f: Formulario): Record<string, string> {
    return f.documentNumber.trim() ? {} : { documentNumber: 'Escribe el número de documento.' };
  }

  /** Obligatorios del paso 2 (RN-25: EPS y contacto de emergencia). El servidor sigue validando. */
  private faltantesPaso2(f: Formulario): Record<string, string> {
    const e: Record<string, string> = {};
    if (!f.firstName.trim()) e['firstName'] = 'Escribe el nombre.';
    if (!f.lastName.trim()) e['lastName'] = 'Escribe el apellido.';
    if (!f.birthDate) e['birthDate'] = 'Indica la fecha de nacimiento.';
    if (!f.email.trim()) e['email'] = 'Escribe el correo.';
    if (!f.phone.trim()) e['phone'] = 'Escribe el teléfono.';
    if (f.epsId === null) e['epsId'] = 'Selecciona la EPS.';
    if (!f.contactoNombre.trim() || !f.contactoParentesco.trim() || !f.contactoTelefono.trim()) {
      e['emergencyContact'] = 'Completa nombre, parentesco y teléfono del contacto de emergencia.';
    }
    if (!f.healthConsent) e['healthConsent'] = 'Se necesita la autorización de datos de salud.';
    if (!f.privacyAccepted) e['privacyAccepted'] = 'Se necesita la aceptación de la política de datos personales.';
    return e;
  }

  protected guardar() {
    const f = this.formulario();
    if (!f) return;
    if (this.errorPolitica()) return;
    this.errores.set({});
    this.errorGeneral.set(null);
    const ya = this.creado();
    if (ya) {
      this.contratar(f, ya);
      return;
    }
    this.guardando.set(true);
    const datos: DatosCliente = {
      documentType: f.documentType,
      documentNumber: f.documentNumber.trim(),
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      birthDate: f.birthDate,
      email: f.email.trim(),
      phone: f.phone.trim(),
      epsId: f.epsId,
      emergencyContact: {
        fullName: f.contactoNombre.trim(),
        relationship: f.contactoParentesco.trim(),
        phone: f.contactoTelefono.trim()
      },
      healthConsent: f.healthConsent,
      privacyAccepted: f.privacyAccepted
    };
    this.api.crear(datos).subscribe({
      next: (r) => {
        if (f.planId === null) {
          this.terminar(r, null);
        } else {
          this.contratar(f, r);
        }
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const { campo, mensaje } = errorConCampo(e);
        if (campo) {
          this.errores.set({ [campo]: mensaje });
          this.paso.set(CAMPOS_PASO_1.includes(campo) ? 1 : 2);
        } else {
          this.errorGeneral.set(mensaje);
        }
      }
    });
  }

  /** Segunda llamada: el cliente ya existe, así que un fallo aquí no se reintenta con POST /clients. */
  private contratar(f: Formulario, cliente: ResultadoCliente) {
    if (f.planId === null) return;
    this.guardando.set(true);
    this.errorContrato.set(null);
    this.membresiasApi
      .contratar({
        memberId: cliente.memberId,
        planId: f.planId,
        payment: { method: f.metodo, status: f.pagoAhora ? 'completed' : 'pending' }
      })
      .subscribe({
        next: () => this.terminar(cliente, this.planes().find((p) => p.id === f.planId)?.name ?? null),
        error: (e: HttpErrorResponse) => {
          this.guardando.set(false);
          this.creado.set(cliente);
          this.paso.set(3);
          this.errorContrato.set(errorDeApi(e).mensaje);
        }
      });
  }

  protected terminarSinPlan() {
    const c = this.creado();
    if (c) this.terminar(c, null);
  }

  private terminar(r: ResultadoCliente, plan: string | null) {
    this.guardando.set(false);
    this.formulario.set(null);
    this.creado.set(null);
    this.resultado.set(r);
    this.planContratado.set(plan);
    this.cargar();
  }

  // ---- renovar o contratar ------------------------------------------------------------------

  protected abrirRenovacion(c: ResumenCliente) {
    this.formulario.set(null);
    this.detalle.set(null);
    this.errorRenovar.set(null);
    this.cargandoRenovacion.set(true);
    this.renovacion.set({ cliente: c, membresia: null, planId: null, metodo: 'cash', pagoAhora: true });
    if (this.planes().length === 0) this.cargarPlanes();
    this.membresiasApi.listar({ memberId: c.memberId }).subscribe({
      next: (l) => {
        const ultima = [...l].sort((a, b) => b.endDate.localeCompare(a.endDate))[0] ?? null;
        this.renovacion.update((r) => (r ? { ...r, membresia: ultima } : r));
        this.cargandoRenovacion.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.errorRenovar.set(errorDeApi(e).mensaje);
        this.cargandoRenovacion.set(false);
      }
    });
  }

  protected cerrarRenovacion() {
    this.renovacion.set(null);
  }

  protected renovar() {
    const r = this.renovacion();
    if (!r) return;
    const pago = { method: r.metodo, status: r.pagoAhora ? ('completed' as const) : ('pending' as const) };
    let peticion;
    if (r.membresia) {
      peticion = this.membresiasApi.renovar(r.membresia.id, r.planId, pago);
    } else if (r.planId !== null) {
      peticion = this.membresiasApi.contratar({ memberId: r.cliente.memberId, planId: r.planId, payment: pago });
    } else {
      this.errorRenovar.set('Selecciona el plan.');
      return;
    }
    this.errorRenovar.set(null);
    this.renovando.set(true);
    peticion.subscribe({
      next: () => {
        this.renovando.set(false);
        this.renovacion.set(null);
        this.cargar();
      },
      error: (e: HttpErrorResponse) => {
        this.renovando.set(false);
        this.errorRenovar.set(errorDeApi(e).mensaje);
      }
    });
  }

  private limpiarVerificacion(reiniciarCasillas = true) {
    if (reiniciarCasillas) {
      this.documentoVerificado = false;
      this.personaPresente = false;
    }
    this.personaEncontrada.set(null);
    this.personaNueva.set(false);
    this.errorBusqueda.set(null);
  }

  private cargar() {
    this.cargando.set(true);
    this.api
      .listar({ q: this.filtro.q, active: this.filtro.active, page: this.paginaActual, size: TAMANO_PAGINA })
      .subscribe({
        next: (pagina) => {
          this.pagina.set(pagina);
          this.error.set(null);
          this.cargando.set(false);
        },
        error: (e: HttpErrorResponse) => {
          this.error.set(errorDeApi(e).mensaje);
          this.cargando.set(false);
        }
      });
  }
}
