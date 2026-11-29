import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { EstablecimientosComponent } from './establecimientos.component';

describe('EstablecimientosComponent (validaciones al crear)', () => {
  let fixture: ComponentFixture<EstablecimientosComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EstablecimientosComponent);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/establishments' }).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();
  });
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;

  async function abrirFormulario() {
    el().querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function escribir(nombre: string, valor: string) {
    const campo = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  async function enviar() {
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const mensajes = () =>
    Array.from(el().querySelectorAll('.nf-error-campo')).map((p) => p.textContent?.trim());

  it('sin nombre ni correo muestra los dos avisos y no llama al servidor', async () => {
    await abrirFormulario();
    await enviar();

    http.expectNone({ method: 'POST', url: '/api/establishments' });
    expect(mensajes()).toEqual(['El nombre es obligatorio', 'El correo de contacto es obligatorio']);
  });

  it('un correo con formato inválido se rechaza con un mensaje claro y sin llamar al servidor', async () => {
    await abrirFormulario();
    for (const correo of ['sin-arroba', 'a@b', 'a b@nexfit.test', '@nexfit.test', 'a@@nexfit.test', 'a@nexfit..test']) {
      escribir('name', 'Gym Centro');
      escribir('contactEmail', correo);
      await enviar();
      expect(mensajes(), correo).toEqual(['El correo de contacto no es válido']);
    }
    http.expectNone({ method: 'POST', url: '/api/establishments' });
  });

  it('un nombre de más de 150 caracteres se rechaza con su mensaje', async () => {
    await abrirFormulario();
    escribir('name', 'N'.repeat(151));
    escribir('contactEmail', 'gym@nexfit.test');
    await enviar();

    http.expectNone({ method: 'POST', url: '/api/establishments' });
    expect(mensajes()).toEqual(['El nombre no puede superar 150 caracteres']);
  });

  it('un correo de más de 150 caracteres se rechaza con su mensaje de longitud', async () => {
    await abrirFormulario();
    escribir('name', 'Gym Centro');
    escribir('contactEmail', `${'c'.repeat(139)}@nexfit.test`);
    await enviar();

    http.expectNone({ method: 'POST', url: '/api/establishments' });
    expect(mensajes()).toEqual(['El correo de contacto no puede superar 150 caracteres']);
  });

  it('con exactamente 150 caracteres sí envía', async () => {
    await abrirFormulario();
    escribir('name', 'N'.repeat(150));
    escribir('contactEmail', `${'c'.repeat(138)}@nexfit.test`);
    await enviar();

    const req = http.expectOne({ method: 'POST', url: '/api/establishments' });
    expect(req.request.body.name).toHaveLength(150);
    expect(req.request.body.contactEmail).toHaveLength(150);
    req.flush({ id: 1 }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: '/api/establishments' }).flush([]);
  });

  it('con datos válidos envía el POST y recarga la lista', async () => {
    await abrirFormulario();
    escribir('name', 'Gym Norte');
    escribir('contactEmail', 'norte@nexfit.test');
    await enviar();

    const req = http.expectOne({ method: 'POST', url: '/api/establishments' });
    expect(req.request.body).toMatchObject({ name: 'Gym Norte', contactEmail: 'norte@nexfit.test' });
    req.flush({ id: 2 }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: '/api/establishments' }).flush([]);
  });

  it('un 400 del servidor (por ejemplo, la zona horaria) se sigue mostrando junto al campo', async () => {
    await abrirFormulario();
    escribir('name', 'Gym Sur');
    escribir('contactEmail', 'sur@nexfit.test');
    await enviar();

    http.expectOne({ method: 'POST', url: '/api/establishments' }).flush(
      { code: 'VALIDATION_ERROR', field: 'timezone', message: 'La zona horaria no es válida' },
      { status: 400, statusText: 'Bad Request' }
    );
    await fixture.whenStable();
    fixture.detectChanges();

    expect(mensajes()).toEqual(['La zona horaria no es válida']);
  });

  it('M04: la zona horaria es un selector con America/Bogota por defecto, no un texto libre', async () => {
    await abrirFormulario();
    const zona = el().querySelector<HTMLSelectElement>('select[name="timezone"]')!;
    expect(zona).not.toBeNull();
    expect(zona.value).toBe('America/Bogota');
    expect(Array.from(zona.options).map((o) => o.value)).toContain('UTC');
  });

  it('M05: tras crear un gimnasio ofrece el enlace a Asignar administrador de ese gimnasio', async () => {
    await abrirFormulario();
    escribir('name', 'Gym Norte');
    escribir('contactEmail', 'norte@nexfit.test');
    await enviar();
    http.expectOne({ method: 'POST', url: '/api/establishments' }).flush(
      { id: 7, name: 'Gym Norte' },
      { status: 201, statusText: 'Created' }
    );
    http.expectOne({ method: 'GET', url: '/api/establishments' }).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const enlace = el().querySelector<HTMLAnchorElement>('a[href*="/administrador"]')!;
    expect(enlace.textContent).toContain('Asignar administrador a Gym Norte');
    expect(enlace.getAttribute('href')).toContain('org=7');
  });
});

describe('EstablecimientosComponent (desde el panel de Plataforma)', () => {
  async function montar(query: Record<string, string>) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: (k: string) => query[k] ?? null } } } }
      ]
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EstablecimientosComponent);
    fixture.detectChanges();
    http
      .expectOne({ method: 'GET', url: '/api/establishments' })
      .flush([{ id: 4, name: 'Iron Peak', contactEmail: 'a@b.co', timezone: 'America/Bogota', active: true, branchCount: 1, clientCount: 2 }]);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('M02: ?nuevo=1 abre directamente el formulario de creación', async () => {
    const el = await montar({ nuevo: '1' });
    expect(el.querySelector('form h2')!.textContent).toContain('Nuevo gimnasio');
  });

  it('M02: ?editar=<id> abre la edición de ese gimnasio', async () => {
    const el = await montar({ editar: '4' });
    expect(el.querySelector('form h2')!.textContent).toContain('Editar gimnasio');
    expect(el.querySelector<HTMLInputElement>('input[name="name"]')!.value).toBe('Iron Peak');
  });

  it('sin parámetros el formulario no se abre', async () => {
    const el = await montar({});
    expect(el.querySelector('form')).toBeNull();
  });
});
