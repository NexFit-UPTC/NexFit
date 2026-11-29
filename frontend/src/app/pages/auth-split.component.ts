import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MarcaComponent } from '../layout/marca.component';

/**
 * Marco de login, registro y completar registro (mockups 04 a 06): panel oscuro con imagen a la izquierda y
 * el formulario a la derecha. Con `grande` el panel muestra «NEX» en blanco y «FIT» en el acento.
 */
@Component({
  selector: 'app-auth-split',
  imports: [RouterLink, MarcaComponent],
  template: `
    <div class="pagina">
      <section class="panel">
        <img class="foto" [class.zoom]="zoom()" [src]="imagen()" alt="" (error)="$any($event.target).hidden = true" />
        <div class="velo" [class.zoom]="zoom()"></div>
        <div class="arriba">
          <a routerLink="/" aria-label="NexFit, inicio"><app-marca [tamano]="40" [sobreOscuro]="true" /></a>
          @if (gimnasio(); as g) {
            <span class="gimnasio">Ingresando a {{ g }}</span>
          }
        </div>
        <div class="abajo">
          @if (grande()) {
            <p class="gigante" aria-hidden="true">NEX<span>FIT</span></p>
          } @else {
            <p class="titular">{{ titular() }}</p>
          }
          <p class="texto">{{ texto() }}</p>
        </div>
      </section>
      <main class="formulario">
        <div class="columna" [style.max-width.px]="ancho()">
          <ng-content />
        </div>
      </main>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .pagina {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      flex-wrap: wrap;
      background: var(--fondo);
    }
    .panel {
      position: relative;
      flex: 1 1 520px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: var(--espacio-5);
      min-height: 640px;
      padding: 44px 52px;
      overflow: hidden;
      color: #ffffff;
      background: #12151a;
    }
    .foto {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0.55;
    }
    .foto.zoom {
      opacity: 1;
      animation: kb 25s ease-out forwards;
    }
    @keyframes kb {
      from {
        transform: scale(1.12) translate(1%, 1%);
      }
      to {
        transform: scale(1) translate(0, 0);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .foto.zoom {
        animation: none;
      }
    }
    .velo {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(18, 21, 26, 0.92) 0%, rgba(18, 21, 26, 0.35) 45%, rgba(18, 21, 26, 0.95) 100%);
    }
    .velo.zoom {
      background: linear-gradient(180deg, rgba(18, 21, 26, 0.8) 0%, rgba(18, 21, 26, 0.05) 40%, rgba(18, 21, 26, 0.78) 100%);
    }
    .arriba,
    .abajo {
      position: relative;
    }
    .arriba {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-12, 12px);
    }
    .arriba a {
      text-decoration: none;
    }
    .gimnasio {
      padding: 8px 16px;
      font-size: 0.875rem;
      font-weight: 600;
      color: #ffffff;
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 999px;
    }
    .abajo {
      display: grid;
      gap: var(--espacio-3);
    }
    .gigante {
      margin: 0;
      font-family: var(--fuente-titulo);
      font-size: clamp(64px, 8.5vw, 120px);
      font-weight: 700;
      line-height: 0.85;
      letter-spacing: -0.04em;
    }
    .gigante span {
      color: var(--acento);
    }
    .titular {
      margin: 0;
      max-width: 520px;
      font-family: var(--fuente-titulo);
      font-size: 2.5rem;
      font-weight: 700;
      line-height: 1.1;
      letter-spacing: -0.03em;
    }
    .texto {
      margin: 0;
      max-width: 460px;
      font-size: 1.1875rem;
      line-height: 1.5;
      color: #d6dae0;
    }
    .formulario {
      flex: 1 1 480px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--espacio-6) var(--espacio-5);
    }
    .columna {
      width: 100%;
      display: grid;
      gap: var(--espacio-4);
    }
    @media (max-width: 720px) {
      .panel {
        flex-basis: 100%;
        min-height: 0;
        padding: var(--espacio-4);
      }
      .formulario {
        flex-basis: 100%;
        padding: var(--espacio-4) var(--espacio-3);
      }
    }
  `
})
export class AuthSplitComponent {
  readonly imagen = input.required<string>();
  readonly texto = input.required<string>();
  readonly titular = input('');
  readonly grande = input(false);
  /** Zoom lento sobre la foto del panel; se apaga con prefers-reduced-motion. */
  readonly zoom = input(false);
  readonly gimnasio = input<string | null>(null);
  readonly ancho = input(420);
}
