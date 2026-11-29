import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Personal, PersonalService } from './personal.service';

const entrenador = (memberId: number, active = true) =>
  ({ memberId, firstName: 'T' + memberId, lastName: 'X', active, roles: ['trainer'] }) as unknown as Personal;

describe('PersonalService', () => {
  let service: PersonalService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PersonalService);
    http = TestBed.inject(HttpTestingController);
  });

  it('listar pide la página y el tamaño, y el rol si se indica', () => {
    service.listar(2, 10, 'staff').subscribe();
    http
      .expectOne({ method: 'GET', url: '/api/staff?page=2&size=10&role=staff' })
      .flush({ content: [], page: 2, size: 10, totalElements: 0, totalPages: 0 });
    service.listar().subscribe();
    http
      .expectOne({ method: 'GET', url: '/api/staff?page=0&size=20' })
      .flush({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('entrenadoresActivos recorre todas las páginas y deja solo a los activos', () => {
    let resultado: Personal[] = [];
    service.entrenadoresActivos().subscribe((r) => (resultado = r));
    http
      .expectOne('/api/staff?page=0&size=50&role=trainer')
      .flush({ content: [entrenador(1), entrenador(2, false)], page: 0, size: 50, totalElements: 3, totalPages: 2 });
    http
      .expectOne('/api/staff?page=1&size=50&role=trainer')
      .flush({ content: [entrenador(3)], page: 1, size: 50, totalElements: 3, totalPages: 2 });
    expect(resultado.map((t) => t.memberId)).toEqual([1, 3]);
    http.verify();
  });

  it('restablecerContrasena hace POST a /auth/users/{userId}/password-reset y devuelve la temporal', () => {
    let clave = '';
    service.restablecerContrasena(21).subscribe((r) => (clave = r.temporaryPassword));
    const req = http.expectOne({ method: 'POST', url: '/api/auth/users/21/password-reset' });
    expect(req.request.body).toEqual({});
    req.flush({ temporaryPassword: 'Temp-123-abc' });
    expect(clave).toBe('Temp-123-abc');
    http.verify();
  });

  it('buscarCuenta hace GET a /auth/users/lookup con el correo como parámetro', () => {
    let id = 0;
    service.buscarCuenta('ana@correo.co').subscribe((c) => (id = c.id));
    const req = http.expectOne((r) => r.method === 'GET' && r.url === '/api/auth/users/lookup');
    expect(req.request.params.get('email')).toBe('ana@correo.co');
    req.flush({ id: 7, firstName: 'Ana', lastName: 'Pérez', email: 'ana@correo.co' });
    expect(id).toBe(7);
    http.verify();
  });
});
