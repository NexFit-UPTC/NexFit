import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { SessionService } from '../core/session.service';
import { PaletaComandosComponent } from './paleta-comandos.component';

@Component({
  selector: 'app-anfitrion-paleta',
  standalone: true,
  imports: [PaletaComandosComponent],
  template: `<app-paleta-comandos [grupos]="grupos()" />`
})
class AnfitrionComponent {
  readonly grupos = signal([
    {
      titulo: 'Recepción',
      esConfiguracion: false,
      opciones: [
        { ruta: '/recepcion', titulo: 'Recepción' },
        { ruta: '/clientes', titulo: 'Clientes' }
      ]
    },
    { titulo: 'Cuenta', esConfiguracion: false, esCuenta: true, opciones: [{ ruta: '/mi-perfil', titulo: 'Mi perfil' }] }
  ]);
}

const GRUPO_MASTER = [
  {
    titulo: 'Master',
    esConfiguracion: false,
    opciones: [
      { ruta: '/panel', titulo: 'Plataforma' },
      { ruta: '/establecimientos', titulo: 'Gimnasios' }
    ]
  },
  { titulo: 'Cuenta', esConfiguracion: false, esCuenta: true, opciones: [{ ruta: '/mi-perfil', titulo: 'Mi perfil' }] }
];

describe('PaletaComandosComponent', () => {
  const rolesFalsos = signal(['staff']);
  const sesionFalsa = { roles: rolesFalsos };

  async function montar() {
    TestBed.configureTestingModule({
      imports: [AnfitrionComponent],
      providers: [provideRouter([]), { provide: SessionService, useValue: sesionFalsa }]
    });
    const fixture = TestBed.createComponent(AnfitrionComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const paleta = fixture.debugElement.children[0].componentInstance as PaletaComandosComponent;
    return { fixture, paleta, navegar };
  }

  beforeEach(() => {
    rolesFalsos.set(['staff']);
  });

  function tecla(key: string, extra: Partial<KeyboardEventInit> = {}): void {
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }));
  }

  it('cerrada al inicio; Ctrl+K abre y enfoca; Esc cierra', async () => {
    const { fixture } = await montar();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    tecla('k', { ctrlKey: true });
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    const dialogo = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    expect(document.activeElement).toBe(dialogo.querySelector('input'));
    tecla('Escape');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('filtra por nombre y ofrece buscar al cliente', async () => {
    const { fixture, paleta } = await montar();
    paleta.abrir();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'Laura';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const opciones = [...fixture.nativeElement.querySelectorAll('[role="option"]')].map((li: Element) => li.textContent);
    expect(opciones.some((t) => t?.includes('Buscar cliente «Laura»'))).toBe(true);
    expect(opciones.some((t) => t?.includes('Recepción'))).toBe(false);
  });

  it('con flechas y Enter navega al comando elegido y cierra', async () => {
    const { fixture, paleta, navegar } = await montar();
    paleta.abrir();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'Laura';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    // Con Recepción hay dos búsquedas («cliente» y «equipo»): la flecha baja a la segunda.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(navegar).toHaveBeenCalledWith(['/equipos'], { queryParams: { q: 'Laura' } });
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('sin Enter previo, Enter ejecuta el primer comando', async () => {
    const { fixture, paleta, navegar } = await montar();
    paleta.abrir();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'Laura';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(navegar).toHaveBeenCalledWith(['/clientes'], { queryParams: { q: 'Laura' } });
  });

  it('muestra «Sin resultados» cuando nada coincide y el rol no tiene búsquedas', async () => {
    rolesFalsos.set(['master']);
    const { fixture, paleta } = await montar();
    fixture.componentInstance.grupos.set(GRUPO_MASTER);
    paleta.abrir();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    input.value = 'zzzz';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sin resultados para «zzzz»');
  });
});
