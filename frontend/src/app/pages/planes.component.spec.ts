import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { routes } from '../app.routes';
import { SessionService } from '../core/session.service';
import { PlanesComponent } from './planes.component';

const plan = {
  id: 3,
  name: 'Mensual',
  description: 'Acceso a todas las sedes',
  price: 90000,
  durationDays: 30,
  benefits: null,
  active: true
};
const anual = { ...plan, id: 4, name: 'Anual', description: null, durationDays: 365, price: 850000, active: false };
const sede = {
  id: 7, name: 'Sede Norte', phone: '3001234567', schedule: 'Lun–Vie 5:30–21:00', addressLine1: 'Calle 1 # 2-3',
  addressLine2: null, city: 'Tunja', department: 'Boyacá', postalCode: null, country: 'Colombia', active: true
};

describe('PlanesComponent · «Planes y sedes» (mockup 22)', () => {
  let fixture: ComponentFixture<PlanesComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(SessionService).establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanesComponent);
    fixture.detectChanges();
  });
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;
  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** La pantalla pide planes y sedes a la vez. */
  async function cargar(planes: object[] = [plan, anual], sedes: object[] = [sede]) {
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush(planes);
    http.expectOne({ method: 'GET', url: '/api/branches' }).flush(sedes);
    await estabilizar();
  }

  function escribir(nombre: string, valor: string) {
    const campo = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  async function abrirNuevo() {
    el().querySelector<HTMLButtonElement>('section[aria-labelledby="titulo-planes"] .encabezado button')!.click();
    await estabilizar();
  }

  it('reúne los planes y las sedes en una sola pantalla', async () => {
    await cargar();
    expect(el().querySelector('h1')!.textContent).toContain('Planes y sedes');
    expect(el().querySelector('h2#titulo-planes')!.textContent).toContain('Planes de membresía');
    expect(el().querySelector('h2#titulo-sedes')!.textContent).toContain('Sedes');
    expect(el().textContent).toContain('Iron Valle');
    expect(el().textContent).toContain('Los planes activos aparecen en la página pública del gimnasio.');
    expect(el().querySelectorAll('.plan')).toHaveLength(2);
    expect(el().querySelectorAll('app-sedes tbody tr')).toHaveLength(1);
  });

  it('muestra cada plan con precio, duración, descripción y estado', async () => {
    await cargar();
    const tarjetas = el().querySelectorAll('.plan');
    expect(tarjetas[0].textContent).toContain('Mensual');
    expect(tarjetas[0].textContent).toMatch(/90[.,]000/);
    expect(tarjetas[0].textContent).toContain('30 días · Acceso a todas las sedes');
    expect(tarjetas[0].textContent).toContain('Activo');
    expect(tarjetas[1].classList).toContain('inactivo');
    expect(tarjetas[1].textContent).toContain('Inactivo');
    expect(tarjetas[1].textContent).toContain('365 días');
  });

  it('las sedes se ven con dirección, horario, teléfono y estado', async () => {
    await cargar();
    const fila = el().querySelector('app-sedes tbody tr')!.textContent!;
    expect(fila).toContain('Sede Norte');
    expect(fila).toContain('Calle 1 # 2-3');
    expect(fila).toContain('Tunja, Boyacá');
    expect(fila).toContain('Lun–Vie 5:30–21:00');
    expect(fila).toContain('3001234567');
    expect(fila).toContain('Activa');
  });

  it('sin planes muestra el aviso', async () => {
    await cargar([]);
    expect(el().textContent).toContain('No hay planes.');
  });

  it('si los planes no cargan, avisa y las sedes siguen visibles', async () => {
    http.expectOne('/api/membership-plans').flush(null, { status: 500, statusText: 'x' });
    http.expectOne('/api/branches').flush([sede]);
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
    expect(el().querySelectorAll('app-sedes tbody tr')).toHaveLength(1);
  });

  it('crear plan: envía precio y duración numéricos y cierra el formulario', async () => {
    await cargar();
    await abrirNuevo();
    escribir('name', 'Trimestral');
    escribir('price', '240000');
    escribir('durationDays', '90');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/membership-plans' });
    expect(req.request.body).toMatchObject({ name: 'Trimestral', price: 240000, durationDays: 90 });
    req.flush({ ...plan, id: 5 }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush([plan]);
    await estabilizar();
    expect(el().querySelector('form')).toBeNull();
  });

  it('editar plan: precarga y hace PUT sobre el plan', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.plan button.editar')!.click();
    await estabilizar();
    expect(el().querySelector<HTMLInputElement>('[name="name"]')!.value).toBe('Mensual');
    expect(el().querySelector<HTMLInputElement>('[name="durationDays"]')!.value).toBe('30');

    escribir('name', 'Mensual Plus');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PUT', url: '/api/membership-plans/3' });
    expect(req.request.body.name).toBe('Mensual Plus');
    req.flush(plan);
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush([plan]);
  });

  it('un 400 se muestra junto al campo', async () => {
    await cargar();
    await abrirNuevo();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/membership-plans' }).flush(
      { code: 'VALIDATION_ERROR', field: 'price', message: 'El precio es obligatorio' },
      { status: 400, statusText: 'Bad Request' }
    );
    await estabilizar();
    expect(el().querySelector('form [role="alert"]')?.textContent).toContain('El precio es obligatorio');
  });

  it('PLAN_NAME_TAKEN (409) sale junto al campo Nombre, no en una alerta general', async () => {
    await cargar();
    await abrirNuevo();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/membership-plans' }).flush(
      { code: 'PLAN_NAME_TAKEN', field: 'name', message: 'Ya existe un plan con ese nombre' },
      { status: 409, statusText: 'Conflict' }
    );
    await estabilizar();
    const campo = el().querySelector('[name="name"]')!.closest('label')!;
    expect(campo.nextElementSibling!.textContent).toContain('Ya existe un plan');
    expect(el().querySelector('form .nf-alerta')).toBeNull();
  });

  it('un 409 sin campo se muestra como alerta del formulario', async () => {
    await cargar();
    await abrirNuevo();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/membership-plans' }).flush(
      { message: 'El gimnasio está inactivo' },
      { status: 409, statusText: 'Conflict' }
    );
    await estabilizar();
    expect(el().querySelector('form .nf-alerta[role="alert"]')?.textContent).toContain('El gimnasio está inactivo');
  });

  it('desactivar plan: PATCH con active=false y recarga; en uno inactivo ofrece Activar', async () => {
    await cargar();
    const botones = el().querySelectorAll<HTMLButtonElement>('.plan button.alternar');
    expect(botones[1].textContent).toContain('Activar');
    expect(botones[0].getAttribute('aria-label')).toBe('Desactivar el plan Mensual');
    botones[0].click();
    const req = http.expectOne({ method: 'PATCH', url: '/api/membership-plans/3/active' });
    expect(req.request.body).toEqual({ active: false });
    req.flush({ ...plan, active: false });
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush([]);
  });

  it('el formulario recibe el foco, Escape lo cierra y el foco vuelve al botón que lo abrió', async () => {
    await cargar();
    const editar = el().querySelector<HTMLButtonElement>('.plan button.editar')!;
    editar.focus();
    editar.click();
    await estabilizar();
    fixture.detectChanges();
    expect(document.activeElement).toBe(el().querySelector('form'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await estabilizar();
    expect(el().querySelector('form')).toBeNull();
    expect(document.activeElement).toBe(editar);
  });

  it('la URL vieja /sedes redirige a /planes y /planes sigue siendo solo del Administrador', () => {
    const hijos = routes.find((r) => r.component !== undefined && r.children?.some((c) => c.path === 'planes'))!.children!;
    const sedes = hijos.find((r) => r.path === 'sedes')!;
    expect(sedes.redirectTo).toBe('planes');
    expect(sedes.pathMatch).toBe('full');
    expect(hijos.find((r) => r.path === 'planes')!.canActivate).toBeDefined();
  });
});
