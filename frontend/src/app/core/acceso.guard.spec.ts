import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, CanActivateFn, provideRouter, Router, UrlTree } from '@angular/router';
import { AVISO_SIN_ACCESO } from './acceso';
import { asignacionesGuard, auditoriaGuard, clasesGuard, rutaAjenaGuard } from './asignaciones.guard';
import { SessionService } from './session.service';

describe('guardas de rol: aviso y destino', () => {
  function evaluar(guard: CanActivateFn, roles: string[]) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(SessionService).roles.set(roles);
    const res = TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as never));
    const destino = res instanceof UrlTree ? TestBed.inject(Router).serializeUrl(res) : res;
    return { destino, mensaje: TestBed.inject(SessionService).mensaje() };
  }
  afterEach(() => TestBed.resetTestingModule());

  it('/auditoria: pasan Administrador y Master, sin aviso', () => {
    expect(evaluar(auditoriaGuard, ['admin'])).toEqual({ destino: true, mensaje: null });
    TestBed.resetTestingModule();
    expect(evaluar(auditoriaGuard, ['master'])).toEqual({ destino: true, mensaje: null });
  });

  it('/auditoria: Cliente, Staff y Entrenador van a /mi-perfil con aviso', () => {
    for (const rol of ['client', 'staff', 'trainer']) {
      expect(evaluar(auditoriaGuard, [rol])).toEqual({ destino: '/mi-perfil', mensaje: AVISO_SIN_ACCESO });
      TestBed.resetTestingModule();
    }
  });

  it('/clases: el Master es rechazado; los roles de gimnasio pasan', () => {
    expect(evaluar(clasesGuard, ['master'])).toEqual({ destino: '/mi-perfil', mensaje: AVISO_SIN_ACCESO });
    for (const rol of ['admin', 'staff', 'trainer', 'client']) {
      TestBed.resetTestingModule();
      expect(evaluar(clasesGuard, [rol])).toEqual({ destino: true, mensaje: null });
    }
  });

  it('una guarda que deja pasar no deja ningún aviso', () => {
    expect(evaluar(asignacionesGuard, ['staff'])).toEqual({ destino: true, mensaje: null });
  });

  it('/admin y /master con sesión: aviso y /mi-perfil', () => {
    expect(evaluar(rutaAjenaGuard, ['admin'])).toEqual({ destino: '/mi-perfil', mensaje: AVISO_SIN_ACCESO });
  });
});
