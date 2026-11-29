import { Component, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { DirectorioGimnasiosComponent } from './directorio-gimnasios.component';

/**
 * Inicio del Cliente sin gimnasio («Aún no estás afiliado»): una cuenta nueva (con correo o con Google) todavía no
 * pertenece a ningún gimnasio y el API no le deja operar. Aquí ve qué hacer (afiliarse en recepción) y puede revisar
 * los gimnasios con sus planes y sedes. «Elegir establecimiento» queda para quien tiene varios.
 */
@Component({
  selector: 'app-inicio-sin-gimnasio',
  imports: [DirectorioGimnasiosComponent],
  styles: `
    .pasos {
      display: grid;
      gap: var(--espacio-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .pasos li {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .paso {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 32px;
      height: 32px;
      font-weight: 600;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 50%;
    }
    .accion {
      font-family: var(--fuente-titulo);
      font-size: 1.25rem;
      font-weight: 700;
      line-height: 1.3;
    }
    .tarjeta-pasos {
      display: grid;
      gap: var(--espacio-3);
    }
    .tarjeta-pasos h2,
    .tarjeta-pasos p {
      margin: 0;
    }
    .revisar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-3);
    }
    .revisar button {
      min-height: 48px;
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <div>
          <p class="nf-fecha">Tu cuenta está lista</p>
          <h1>Aún no tienes afiliación</h1>
        </div>
      </div>

      <section class="nf-tarjeta tarjeta-pasos" aria-labelledby="t-que-hacer">
        <h2 id="t-que-hacer">Qué hacer ahora</h2>
        <p class="accion">Ve a recepción de un gimnasio con tu documento.</p>
        <p class="nf-ayuda">
          Mientras no pertenezcas a un gimnasio no puedes registrar entradas, reservar clases ni ver rutinas.
        </p>
        <ol class="pasos">
          <li><span class="paso" aria-hidden="true">1</span>Mira abajo los gimnasios, sus planes y sus sedes, y elige el tuyo.</li>
          <li><span class="paso" aria-hidden="true">2</span>Ve a recepción con tu documento: te afilian y eligen tu plan.</li>
          <li><span class="paso" aria-hidden="true">3</span>Paga en la sede. Desde ese día entras, reservas y entrenas desde NexFit.</li>
        </ol>
        <div class="revisar">
          <button type="button" class="nf-boton-sec" [disabled]="revisando()" (click)="revisar(true)">Ya me afiliaron</button>
          @if (aviso(); as a) {
            <p class="nf-ayuda" role="status">{{ a }}</p>
          }
        </div>
      </section>

      <section aria-labelledby="t-gimnasios">
        <h2 id="t-gimnasios">Gimnasios en NexFit</h2>
        <app-directorio-gimnasios modo="afiliacion" />
      </section>
    </section>
  `
})
export class InicioSinGimnasioComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly revisando = signal(false);
  protected readonly aviso = signal<string | null>(null);

  ngOnInit(): void {
    // Si ya hay gimnasios (alguien abrió esta ruta a mano, o lo afiliaron mientras tanto), no es esta pantalla.
    void this.revisar(false);
  }

  /** Mira de nuevo a qué gimnasios pertenece: uno entra directo, varios eligen, ninguno se queda aquí. */
  protected async revisar(avisar: boolean): Promise<void> {
    if (this.revisando()) return;
    this.revisando.set(true);
    this.aviso.set(null);
    try {
      const lista = await this.auth.listarEstablecimientos();
      if (lista.length === 1) {
        const entro = await this.auth.elegirEstablecimiento(lista[0].organizationId);
        if (!entro && avisar) this.aviso.set('Tu gimnasio todavía no puede operar. Pregunta en recepción.');
      } else if (lista.length > 1) {
        await this.router.navigateByUrl('/establecimiento');
      } else if (avisar) {
        this.aviso.set('Todavía no tienes afiliación a ningún gimnasio. Pregunta en recepción si ya terminaron tu afiliación.');
      }
    } catch {
      if (avisar) this.aviso.set('No se pudo revisar tu afiliación. Inténtalo de nuevo.');
    } finally {
      this.revisando.set(false);
    }
  }
}
