import { Directive, effect, ElementRef, inject, input, LOCALE_ID, OnDestroy } from '@angular/core';

/**
 * Cifras que cuentan hacia arriba (M6): la cifra de Inicio sube desde cero hasta
 * su valor una sola vez, al entrar en pantalla (1,2 s, curva de salida). Con
 * «reducir movimiento», sin IntersectionObserver o sin animación por fotogramas,
 * muestra el valor final de inmediato. Si el valor cambia después, muestra el
 * final sin volver a contar.
 */
@Directive({
  selector: '[appContar]',
  standalone: true
})
export class ContarDirective implements OnDestroy {
  /** Valor final. */
  readonly valor = input.required<number>({ alias: 'appContar' });
  /** Decimales del formato numérico según el idioma de la app. */
  readonly decimales = input(0, { alias: 'appContarDecimales' });
  /** Duración del conteo en ms (solo para pruebas; el valor real es 1200). */
  readonly duracion = input(1200, { alias: 'appContarDuracion' });

  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly locale = inject(LOCALE_ID);
  private contado = false;
  private observador: IntersectionObserver | null = null;
  private fotograma: number | null = null;

  constructor() {
    effect(() => {
      const destino = this.valor();
      if (!this.contado) {
        this.contado = true;
        this.empezar(destino);
      } else {
        this.mostrar(destino);
      }
    });
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    if (this.fotograma !== null) cancelAnimationFrame(this.fotograma);
  }

  private empezar(destino: number): void {
    const el = this.elemento.nativeElement;
    if (
      this.movimientoReducido() ||
      typeof IntersectionObserver === 'undefined' ||
      typeof requestAnimationFrame === 'undefined'
    ) {
      this.mostrar(destino);
      return;
    }
    this.mostrar(0);
    this.observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          this.observador?.disconnect();
          this.animar(destino);
        }
      },
      { threshold: 0.1 }
    );
    this.observador.observe(el);
  }

  private animar(destino: number): void {
    const inicio = performance.now();
    const duracion = Math.max(0, this.duracion());
    // El sello de requestAnimationFrame no comparte reloj con performance.now en todos
    // los entornos: el avance se mide siempre con performance.now().
    const paso = () => {
      const ahora = performance.now();
      const t = duracion === 0 ? 1 : Math.max(0, Math.min(1, (ahora - inicio) / duracion));
      const avance = 1 - Math.pow(1 - t, 3);
      this.mostrar(destino * avance);
      if (t < 1) {
        this.fotograma = requestAnimationFrame(paso);
      } else {
        this.mostrar(destino);
      }
    };
    this.fotograma = requestAnimationFrame(paso);
  }

  private mostrar(valor: number): void {
    const d = this.decimales();
    this.elemento.nativeElement.textContent = valor.toLocaleString(this.locale, {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  }

  private movimientoReducido(): boolean {
    try {
      return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }
}
