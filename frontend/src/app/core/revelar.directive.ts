import { Directive, ElementRef, inject, OnDestroy, OnInit } from '@angular/core';

/**
 * Revelado al hacer scroll (M4): la fila entra con el desvanecido de la propuesta
 * una sola vez, cuando aparece en pantalla. Sin IntersectionObserver o con
 * «reducir movimiento», el contenido se muestra de inmediato: nunca se oculta.
 */
@Directive({
  selector: '[appRevelar]',
  standalone: true
})
export class RevelarDirective implements OnInit, OnDestroy {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private observador: IntersectionObserver | null = null;

  ngOnInit(): void {
    const el = this.elemento.nativeElement;
    el.classList.add('nf-revelar');
    if (this.movimientoReducido() || typeof IntersectionObserver === 'undefined') {
      el.classList.add('nf-visible');
      return;
    }
    this.observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          el.classList.add('nf-visible');
          this.observador?.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    this.observador.observe(el);
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  private movimientoReducido(): boolean {
    try {
      return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }
}
