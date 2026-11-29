import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { SessionService } from '../core/session.service';

/**
 * A dónde llega cada persona tras iniciar sesión (NEX-155): el login termina siempre en «/», y el enrutado real
 * (guards y redirecciones de app.routes.ts) decide la pantalla. Cambiar el destino del Cliente sin gimnasio no puede
 * mover a ningún otro rol.
 */
describe('destino tras iniciar sesión, por rol', () => {
  let http: HttpTestingController;
  let sesion: SessionService;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SessionService);
    harness = await RouterTestingHarness.create();
  });

  const url = () => TestBed.inject(Router).url;

  async function entrarConRol(roles: string[]) {
    sesion.estado.set('activa');
    sesion.roles.set(roles);
    await harness.navigateByUrl('/');
    return url();
  }

  /** Atiende GET /auth/establishments, que piden la pantalla «Elige tu gimnasio» y la de «Aún no estás afiliado». */
  async function atenderEstablecimientos(cuerpo: object[]) {
    for (const r of http.match('/api/auth/establishments')) r.flush(cuerpo);
    // La redirección ocurre después de la respuesta: se deja correr la navegación pendiente.
    for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r));
    await harness.fixture.whenStable();
  }

  it('Cliente con un gimnasio → /inicio', async () => {
    expect(await entrarConRol(['client'])).toBe('/inicio');
  });

  it('Entrenador → /mis-alumnos', async () => {
    expect(await entrarConRol(['trainer'])).toBe('/mis-alumnos');
  });

  it('Recepción → /recepcion', async () => {
    expect(await entrarConRol(['staff'])).toBe('/recepcion');
  });

  it('Administrador → /panel', async () => {
    expect(await entrarConRol(['admin'])).toBe('/panel');
  });

  it('Master → /panel', async () => {
    expect(await entrarConRol(['master'])).toBe('/panel');
  });

  it('Cliente con varios gimnasios → /establecimiento, y ahí se queda a elegir', async () => {
    sesion.estado.set('sin-establecimiento');
    await harness.navigateByUrl('/');
    await atenderEstablecimientos([
      { organizationId: 1, name: 'Gym Norte', roles: ['client'] },
      { organizationId: 2, name: 'Gym Sur', roles: ['client'] }
    ]);
    expect(url()).toBe('/establecimiento');
  });

  it('Cliente sin gimnasio → «Aún no estás afiliado» en /afiliacion', async () => {
    sesion.estado.set('sin-establecimiento');
    await harness.navigateByUrl('/');
    await atenderEstablecimientos([]);
    expect(url()).toBe('/afiliacion');
  });

  it('un rol con gimnasio no puede abrir /afiliacion ni /afiliacion/perfil: vuelve a su pantalla', async () => {
    for (const [roles, destino] of [
      [['client'], '/inicio'],
      [['trainer'], '/mis-alumnos'],
      [['staff'], '/recepcion'],
      [['admin'], '/panel'],
      [['master'], '/panel']
    ] as const) {
      sesion.estado.set('activa');
      sesion.roles.set([...roles]);
      await harness.navigateByUrl('/afiliacion');
      expect(url()).toBe(destino);
      await harness.navigateByUrl('/afiliacion/perfil');
      expect(url()).toBe(destino);
    }
  });
});
