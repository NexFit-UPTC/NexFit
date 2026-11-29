import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RevelarDirective } from './revelar.directive';

type CallbackObservador = (entradas: IntersectionObserverEntry[]) => void;

class ObservadorFalso {
  static instancias: ObservadorFalso[] = [];
  constructor(private readonly callback: CallbackObservador) {
    ObservadorFalso.instancias.push(this);
  }
  observe(): void {
    /* La prueba dispara la intersección a mano. */
  }
  unobserve(): void {
    /* Sin uso. */
  }
  disconnect(): void {
    /* Sin uso. */
  }
  disparar(visible: boolean): void {
    this.callback([{ isIntersecting: visible } as IntersectionObserverEntry]);
  }
}

@Component({
  selector: 'app-anfitrion-revelar',
  standalone: true,
  imports: [RevelarDirective],
  template: `<p appRevelar>Una fila</p>`
})
class AnfitrionComponent {}

describe('RevelarDirective', () => {
  const ObservadorReal = (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
  const matchMediaReal = window.matchMedia;

  beforeEach(() => {
    ObservadorFalso.instancias = [];
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver =
      ObservadorFalso as unknown as typeof IntersectionObserver;
    window.matchMedia = (() => ({ matches: false }) as MediaQueryList) as typeof window.matchMedia;
  });

  afterEach(() => {
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = ObservadorReal;
    window.matchMedia = matchMediaReal;
  });

  it('marca la fila para revelar y la muestra al entrar en pantalla, una sola vez', async () => {
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    const fila = fixture.nativeElement.querySelector('p');
    expect(fila.classList.contains('nf-revelar')).toBe(true);
    expect(fila.classList.contains('nf-visible')).toBe(false);

    ObservadorFalso.instancias[0].disparar(true);
    expect(fila.classList.contains('nf-visible')).toBe(true);
  });

  it('no muestra la fila si aún no entró en pantalla', async () => {
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    ObservadorFalso.instancias[0].disparar(false);
    expect(fixture.nativeElement.querySelector('p').classList.contains('nf-visible')).toBe(false);
  });

  it('muestra el contenido de inmediato con reducir movimiento', async () => {
    window.matchMedia = (() => ({ matches: true }) as MediaQueryList) as typeof window.matchMedia;
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('p').classList.contains('nf-visible')).toBe(true);
    expect(ObservadorFalso.instancias).toHaveLength(0);
  });

  it('muestra el contenido de inmediato sin IntersectionObserver', async () => {
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = undefined;
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('p').classList.contains('nf-visible')).toBe(true);
  });
});
