import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionService } from '../core/session.service';
import { InicioSinGimnasioComponent } from './inicio-sin-gimnasio.component';

const pagina = {
  content: [
    { id: 7, name: 'Iron Gym', branches: [{ name: 'Centro', addressLine1: 'Calle 1', addressLine2: null, city: 'Tunja', department: 'Boyacá' }] }
  ],
  page: 0, size: 12, totalElements: 1, totalPages: 1
};
const detalle = {
  id: 7,
  name: 'Iron Gym',
  branches: [{ name: 'Centro', addressLine1: 'Calle 1', addressLine2: 'Local 2', city: 'Tunja', department: 'Boyacá' }],
  plans: [{ name: 'Mensual', price: 90000, durationDays: 30 }]
};

describe('InicioSinGimnasioComponent', () => {
  let fixture: ComponentFixture<InicioSinGimnasioComponent>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;
  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto)!;
  const estabilizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  /** Monta la pantalla y atiende la revisión de afiliación y el directorio. */
  async function montar(afiliaciones: object[] = []) {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(SessionService).estado.set('sin-establecimiento');
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(InicioSinGimnasioComponent);
    fixture.detectChanges();
    http.expectOne('/api/auth/establishments').flush(afiliaciones);
    http.expectOne('/api/public/gyms?page=0&size=12').flush(pagina);
    await estabilizar();
  }

  afterEach(() => http.verify());

  it('dice que aún no está afiliado y qué hacer ahora, en español claro', async () => {
    await montar();

    expect(el().querySelector('h1')?.textContent).toContain('Aún no tienes afiliación');
    expect(el().textContent).toContain('Ve a recepción de un gimnasio con tu documento.');
    expect(el().textContent).toContain('te afilian y eligen tu plan');
    expect(el().textContent).toContain('no puedes registrar entradas, reservar clases ni ver rutinas');
    expect(el().textContent).not.toContain('establecimiento');
  });

  it('muestra el directorio de gimnasios con el mismo componente de la página pública', async () => {
    await montar();

    expect(el().querySelector('app-directorio-gimnasios')).not.toBeNull();
    expect(el().textContent).toContain('Iron Gym');
    expect(el().textContent).toContain('Centro · Tunja');
    // En este modo no hay nada que «ingresar»: solo consultar planes y sedes.
    expect(el().textContent).not.toContain('Ingresar al gimnasio');
  });

  it('cada gimnasio despliega sus planes y sedes, y el detalle se pide una sola vez', async () => {
    await montar();

    boton('Ver planes y sedes').click();
    http.expectOne('/api/public/gyms/7').flush(detalle);
    await estabilizar();
    const abierto = el().querySelector('#detalle-7')!;
    expect(abierto.textContent).toContain('Mensual');
    // El separador de miles depende del idioma del entorno de pruebas: se acepta punto o coma.
    expect(abierto.textContent?.replace(/\s/g, '')).toMatch(/\$90[.,]000/);
    expect(abierto.textContent).toContain('30 días');
    expect(abierto.textContent?.replace(/\s+/g, ' ')).toContain('Calle 1, Local 2, Tunja');
    expect(abierto.textContent).toContain('El pago se hace en recepción');
    expect(boton('Ocultar planes y sedes').getAttribute('aria-expanded')).toBe('true');

    boton('Ocultar planes y sedes').click();
    await estabilizar();
    expect(el().querySelector('#detalle-7')).toBeNull();
    boton('Ver planes y sedes').click();
    await estabilizar();
    expect(el().querySelector('#detalle-7')?.textContent).toContain('Mensual');
    // http.verify() confirma que no hubo un segundo GET /public/gyms/7.
  });

  it('si no se pueden cargar los planes, lo avisa', async () => {
    await montar();

    boton('Ver planes y sedes').click();
    http.expectOne('/api/public/gyms/7').flush({}, { status: 500, statusText: 'Error' });
    await estabilizar();

    expect(el().querySelector('#detalle-7 [role="alert"]')?.textContent).toContain('No se pudieron cargar los planes');
  });

  describe('«Ya me afiliaron»', () => {
    it('sin afiliación todavía, avisa y se queda', async () => {
      await montar();

      boton('Ya me afiliaron').click();
      http.expectOne('/api/auth/establishments').flush([]);
      await estabilizar();

      expect(el().querySelector('.revisar [role="status"]')?.textContent).toContain('Todavía no tienes afiliación');
      expect(navegar).not.toHaveBeenCalled();
    });

    it('con un solo gimnasio lo elige y entra', async () => {
      await montar();

      boton('Ya me afiliaron').click();
      http.expectOne('/api/auth/establishments').flush([{ organizationId: 3, name: 'Iron Gym', roles: ['client'] }]);
      await Promise.resolve();
      const post = http.expectOne({ method: 'POST', url: '/api/auth/establishment' });
      expect(post.request.body).toEqual({ organizationId: 3 });
      post.flush(null, { status: 204, statusText: '' });
      await Promise.resolve();
      http
        .expectOne('/api/me')
        .flush({
          identity: { firstName: 'A', lastName: 'B', email: 'a@x.co' },
          affiliation: { organizationId: 3, organizationName: 'Iron Gym', roles: ['client'] }
        });
      await fixture.whenStable();
      expect(navegar).toHaveBeenCalledWith('/');
    });

    it('con varios gimnasios va a elegir uno', async () => {
      await montar();

      boton('Ya me afiliaron').click();
      http.expectOne('/api/auth/establishments').flush([
        { organizationId: 1, name: 'A', roles: ['client'] },
        { organizationId: 2, name: 'B', roles: ['client'] }
      ]);
      await estabilizar();

      expect(navegar).toHaveBeenCalledWith('/establecimiento');
    });
  });

  it('si al abrirla ya tiene varios gimnasios (la abrió a mano), va a elegir y no avisa nada', async () => {
    await montar([
      { organizationId: 1, name: 'A', roles: ['client'] },
      { organizationId: 2, name: 'B', roles: ['client'] }
    ]);

    expect(navegar).toHaveBeenCalledWith('/establecimiento');
    expect(el().querySelector('.revisar [role="status"]')).toBeNull();
  });
});
