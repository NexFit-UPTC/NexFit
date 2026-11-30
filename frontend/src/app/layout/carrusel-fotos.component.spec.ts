import { TestBed } from '@angular/core/testing';
import { CarruselFotosComponent } from './carrusel-fotos.component';

describe('CarruselFotosComponent (NEX-162)', () => {
  const fotos = [
    { src: '/a.jpg', alt: 'Foto A' },
    { src: '/b.jpg', alt: 'Foto B' },
    { src: '/c.jpg', alt: 'Foto C' }
  ];

  function montar() {
    const f = TestBed.createComponent(CarruselFotosComponent);
    f.componentRef.setInput('fotos', fotos);
    f.detectChanges();
    return f;
  }

  it('muestra solo la primera foto y le da texto alternativo solo a la visible', () => {
    const el: HTMLElement = montar().nativeElement;
    const imgs = [...el.querySelectorAll('img')];
    expect(imgs.length).toBe(3);
    expect(imgs.map((i) => i.classList.contains('visible'))).toEqual([true, false, false]);
    expect(imgs.map((i) => i.getAttribute('alt'))).toEqual(['Foto A', '', '']);
  });

  it('cambia de foto con los puntos, que dicen cuál está activa', () => {
    const f = montar();
    const el: HTMLElement = f.nativeElement;
    const puntos = [...el.querySelectorAll<HTMLButtonElement>('.puntos button')];
    expect(puntos.length).toBe(3);
    puntos[2].click();
    f.detectChanges();
    expect(el.querySelector('img.visible')?.getAttribute('src')).toBe('/c.jpg');
    expect(puntos[2].getAttribute('aria-pressed')).toBe('true');
    expect(puntos[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('avanza sola cada intervalo y se detiene al pasar el puntero', () => {
    vi.useFakeTimers();
    try {
      const f = montar();
      const el: HTMLElement = f.nativeElement;
      vi.advanceTimersByTime(5000);
      f.detectChanges();
      expect(el.querySelector('img.visible')?.getAttribute('src')).toBe('/b.jpg');
      el.querySelector('.marco')!.dispatchEvent(new Event('mouseenter'));
      vi.advanceTimersByTime(10000);
      f.detectChanges();
      expect(el.querySelector('img.visible')?.getAttribute('src')).toBe('/b.jpg');
    } finally {
      vi.useRealTimers();
    }
  });
});
