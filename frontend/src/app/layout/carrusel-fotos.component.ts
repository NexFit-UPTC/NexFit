import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';

export interface FotoCarrusel {
  src: string;
  alt: string;
}

/**
 * Fotos que se alternan con un fundido y un acercamiento lento (NEX-162). Se usa en la portada pública y en el Inicio
 * del Cliente. Se detiene al pasar el puntero o enfocar un punto, y queda quieta si la persona pidió menos movimiento.
 */
@Component({
  selector: 'app-carrusel-fotos',
  template: `
    <div class="marco" (mouseenter)="pausado.set(true)" (mouseleave)="pausado.set(false)"
         role="group" aria-roledescription="carrusel" [attr.aria-label]="etiqueta()">
      @for (f of fotos(); track f.src; let i = $index) {
        <img [src]="f.src" [attr.alt]="i === actual() ? f.alt : ''" [attr.aria-hidden]="i === actual() ? null : 'true'"
             [class.visible]="i === actual()" [attr.loading]="i === 0 ? 'eager' : 'lazy'" />
      }
      <div class="capa" aria-hidden="true"></div>
      @if (fotos().length > 1) {
        <div class="puntos">
          @for (f of fotos(); track f.src; let i = $index) {
            <button type="button" [class.activo]="i === actual()" [attr.aria-label]="'Ver foto ' + (i + 1) + ' de ' + fotos().length"
                    [attr.aria-pressed]="i === actual()" (click)="ir(i)" (focus)="pausado.set(true)" (blur)="pausado.set(false)">
              <span></span>
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .marco {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: inherit;
      overflow: hidden;
      border-radius: var(--radio-grande);
      background: var(--lateral);
      box-shadow: var(--sombra);
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transform: scale(1.04);
      transition:
        opacity 0.9s ease,
        transform 6s ease-out;
    }
    img.visible {
      opacity: 1;
      transform: scale(1.12);
    }
    .capa {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, transparent 55%, rgba(0, 0, 0, 0.45));
      pointer-events: none;
    }
    .puntos {
      position: absolute;
      inset: auto 0 6px;
      display: flex;
      justify-content: center;
    }
    .puntos button {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      padding: 0;
      background: none;
      border: 0;
      cursor: pointer;
    }
    .puntos span {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.55);
      transition:
        width 0.3s ease,
        background-color 0.3s ease;
    }
    .puntos button.activo span {
      width: 22px;
      background: var(--acento);
    }
    .puntos button:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: -4px;
      border-radius: 999px;
    }
    @media (prefers-reduced-motion: reduce) {
      img,
      img.visible {
        transform: none;
        transition: opacity 0.2s linear;
      }
    }
  `
})
export class CarruselFotosComponent implements OnInit {
  readonly fotos = input.required<FotoCarrusel[]>();
  readonly etiqueta = input('Fotos del gimnasio');
  /** Milisegundos entre fotos. */
  readonly intervalo = input(5000);

  protected readonly actual = signal(0);
  protected readonly pausado = signal(false);
  private readonly destruir = inject(DestroyRef);

  ngOnInit() {
    const quieto = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quieto || this.fotos().length < 2) return;
    const id = setInterval(() => {
      if (!this.pausado()) this.actual.update((i) => (i + 1) % this.fotos().length);
    }, this.intervalo());
    this.destruir.onDestroy(() => clearInterval(id));
  }

  protected ir(i: number) {
    this.actual.set(i);
  }
}
