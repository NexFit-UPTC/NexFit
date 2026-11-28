import { Component, input } from '@angular/core';

/** Logo de NexFit: cuadro con el acento, «N» y dos discos, más el nombre en Space Grotesk 700. */
@Component({
  selector: 'app-marca',
  template: `
    <span class="marca" [class.claro]="sobreOscuro()">
      <span class="logo" [style.width.px]="tamano()" [style.height.px]="tamano()" aria-hidden="true">
        <svg [attr.width]="tamano() * 0.7" [attr.height]="tamano() * 0.7" viewBox="0 0 64 64" fill="none">
          <path d="M19 45V19l26 26V19" stroke="currentColor" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" />
          <rect x="10" y="25" width="5" height="14" rx="2.5" fill="currentColor" />
          <rect x="49" y="25" width="5" height="14" rx="2.5" fill="currentColor" />
        </svg>
      </span>
      @if (nombre()) {
        <span class="nombre">NexFit</span>
      }
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .marca {
      display: inline-flex;
      align-items: center;
      gap: var(--espacio-12, 12px);
      color: var(--texto);
    }
    .marca.claro {
      color: #ffffff;
    }
    .logo {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 25%;
    }
    .nombre {
      font-family: var(--fuente-titulo);
      font-size: 1.375rem;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
  `
})
export class MarcaComponent {
  readonly tamano = input(40);
  readonly nombre = input(true);
  readonly sobreOscuro = input(false);
}
