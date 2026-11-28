import { Component } from '@angular/core';
import { MarcaComponent } from '../layout/marca.component';

/** Marco común de las pantallas de acceso secundarias: marca de NexFit y tarjeta; el contenido de cada pantalla va dentro. */
@Component({
  selector: 'app-auth-shell',
  imports: [MarcaComponent],
  template: `
    <div class="fondo">
      <main class="tarjeta">
        <app-marca [tamano]="40" />
        <p class="lema">Gestión inteligente de gimnasios</p>
        <ng-content />
      </main>
      <p class="pie">NexFit · UPTC · 2026</p>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .fondo {
      min-height: 100vh;
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--espacio-4);
      padding: var(--espacio-4) var(--espacio-3);
      background: var(--fondo);
    }

    .tarjeta {
      width: 100%;
      max-width: 440px;
      display: grid;
      gap: var(--espacio-3);
      padding: var(--espacio-5) 28px 28px;
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }

    .lema {
      margin: 0 0 var(--espacio-2);
      color: var(--texto-suave);
    }

    .pie {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }

    @media (max-width: 480px) {
      .tarjeta {
        padding: var(--espacio-4) 20px 20px;
      }
    }
  `
})
export class AuthShellComponent {}
