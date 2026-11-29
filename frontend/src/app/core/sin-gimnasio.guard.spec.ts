import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, UrlTree } from '@angular/router';
import { sinGimnasioGuard } from './sin-gimnasio.guard';
import { EstadoSesion, SessionService } from './session.service';

describe('sinGimnasioGuard', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  function evaluar(estado: EstadoSesion, roles: string[] = []) {
    const sesion = TestBed.inject(SessionService);
    sesion.estado.set(estado);
    sesion.roles.set(roles);
    const r = TestBed.runInInjectionContext(() => sinGimnasioGuard({} as ActivatedRouteSnapshot, {} as never));
    return r instanceof UrlTree ? TestBed.inject(Router).serializeUrl(r) : r;
  }

  it('deja pasar solo a una sesión sin gimnasio activo', () => {
    expect(evaluar('sin-establecimiento')).toBe(true);
  });

  it('cualquier otro estado o rol vuelve a «/», donde los guards de siempre deciden', () => {
    expect(evaluar('activa', ['client'])).toBe('/');
    expect(evaluar('activa', ['trainer'])).toBe('/');
    expect(evaluar('activa', ['staff'])).toBe('/');
    expect(evaluar('activa', ['admin'])).toBe('/');
    expect(evaluar('activa', ['master'])).toBe('/');
    expect(evaluar('anonimo')).toBe('/');
  });
});
