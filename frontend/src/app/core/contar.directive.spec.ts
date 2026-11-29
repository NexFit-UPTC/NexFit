import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ContarDirective } from './contar.directive';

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
  disparar(): void {
    this.callback([{ isIntersecting: true } as IntersectionObserverEntry]);
  }
}

@Component({
  selector: 'app-anfitrion-contar',
  standalone: true,
  imports: [ContarDirective],
  template: `<span [appContar]="valor()" [appContarDecimales]="1" [appContarDuracion]="60">{{ valor() }}</span>`
})
class AnfitrionComponent {
  readonly valor = signal(72.5);
}

describe('ContarDirective', () => {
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

  it('cuenta hacia arriba una sola vez al entrar en pantalla y termina en el valor final', async () => {
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent], providers: [{ provide: LOCALE_ID, useValue: 'es-CO' }] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    const cifra = fixture.nativeElement.querySelector('span');
    expect(cifra.textContent).toBe('0,0');
    ObservadorFalso.instancias[0].disparar();
    await new Promise((r) => setTimeout(r, 200));
    expect(cifra.textContent).toBe('72,5');
  });

  it('muestra el valor final de inmediato con reducir movimiento', async () => {
    window.matchMedia = (() => ({ matches: true }) as MediaQueryList) as typeof window.matchMedia;
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent], providers: [{ provide: LOCALE_ID, useValue: 'es-CO' }] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('span').textContent).toBe('72,5');
    expect(ObservadorFalso.instancias).toHaveLength(0);
  });

  it('muestra el valor final de inmediato sin IntersectionObserver', async () => {
    (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = undefined;
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent], providers: [{ provide: LOCALE_ID, useValue: 'es-CO' }] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('span').textContent).toBe('72,5');
  });

  it('si el valor cambia después, muestra el final sin volver a contar', async () => {
    const fixture = TestBed.configureTestingModule({ imports: [AnfitrionComponent], providers: [{ provide: LOCALE_ID, useValue: 'es-CO' }] }).createComponent(AnfitrionComponent);
    fixture.detectChanges();
    ObservadorFalso.instancias[0].disparar();
    await new Promise((r) => setTimeout(r, 200));
    fixture.componentInstance.valor.set(10);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('span').textContent).toBe('10,0');
  });
});
