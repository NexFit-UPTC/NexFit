import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Ruta inexistente: avisa en vez de volver a la portada sin decir nada. */
@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink],
  styles: `
    main {
      display: grid;
      justify-items: center;
      gap: var(--espacio-3);
      min-height: 100dvh;
      align-content: center;
      padding: var(--espacio-4);
      text-align: center;
    }
    h1,
    p {
      margin: 0;
    }
  `,
  template: `
    <main>
      <h1>No encontramos esa página</h1>
      <p class="nf-ayuda">La dirección no existe o ya no está disponible.</p>
      <a class="nf-boton" routerLink="/">Ir al inicio</a>
    </main>
  `
})
export class NoEncontradaComponent {}
