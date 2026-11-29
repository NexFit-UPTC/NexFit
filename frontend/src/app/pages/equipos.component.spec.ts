import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../core/session.service';
import { EquiposComponent } from './equipos.component';

const sede = {
  id: 3, name: 'Sede Norte', phone: null, schedule: null, addressLine1: 'Calle 1', addressLine2: null,
  city: 'Tunja', department: 'Boyacá', postalCode: null, country: 'Colombia', active: true
};
const cinta = {
  id: 1, branchId: 3, branchName: 'Sede Norte', name: 'Cinta Pro', category: 'Cardio', status: 'available',
  acquisitionDate: '2025-03-10', imageUrl: null
};
const prensa = { ...cinta, id: 2, name: 'Prensa', category: 'Fuerza', status: 'maintenance', imageUrl: 'https://cdn/p.png' };
const caminadora = { ...cinta, id: 3, name: 'Caminadora #4', status: 'out_of_service' };

describe('EquiposComponent', () => {
  let fixture: ComponentFixture<EquiposComponent>;
  let http: HttpTestingController;

  async function montar(roles: string[], datos: object[] = [cinta, prensa]) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const sesion = TestBed.inject(SessionService);
    sesion.roles.set(roles);
    sesion.establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EquiposComponent);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/branches' }).flush([sede]);
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush(datos);
    await estabilizar();
  }
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;
  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const chips = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.chips button'));

  // ---- Staff: la vista de siempre ---------------------------------------------------------------

  it('muestra las tarjetas con imagen propia o la ilustración por categoría', async () => {
    await montar(['staff']);
    const imgs = el().querySelectorAll<HTMLImageElement>('.nf-media img');
    expect(imgs).toHaveLength(2);
    expect(imgs[0].getAttribute('src')).toBe('/img/equipos/cardio.svg');
    expect(imgs[1].getAttribute('src')).toBe('https://cdn/p.png');
    expect(el().textContent).toContain('En mantenimiento');
  });

  it('el Staff solo consulta: sin botones de registrar, editar ni cambio de estado', async () => {
    await montar(['staff']);
    expect(el().querySelector('.nf-cabecera button')).toBeNull();
    expect(el().querySelectorAll('.nf-media button, .nf-media select')).toHaveLength(0);
  });

  it('el Staff conserva su título, sus tres filtros del servidor y no ve las piezas del Administrador', async () => {
    await montar(['staff']);
    expect(el().querySelector('h1')!.textContent).toBe('Equipo de las sedes');
    expect(el().querySelector('select[name="filtroSede"]')).not.toBeNull();
    expect(el().querySelector('select[name="filtroEstado"]')).not.toBeNull();
    expect(el().querySelector('input[name="filtroCategoria"]')).not.toBeNull();
    expect(el().querySelector('.chips')).toBeNull();
    expect(el().querySelector('.tarjetas')).toBeNull();
    expect(el().querySelector('aside')).toBeNull();
    expect(el().textContent).not.toContain('Cambiar estado');
    expect(el().textContent).not.toContain('Registrar equipo');
  });

  it('el Staff filtra por estado en el servidor', async () => {
    await montar(['staff']);
    const select = el().querySelector<HTMLSelectElement>('select[name="filtroEstado"]')!;
    select.value = 'maintenance';
    select.dispatchEvent(new Event('change'));
    http.expectOne({ method: 'GET', url: '/api/equipment?status=maintenance' }).flush([prensa]);
    await estabilizar();
    expect(el().querySelectorAll('.nf-media')).toHaveLength(1);
  });

  // ---- Administrador (mockup 21) ----------------------------------------------------------------

  it('el Administrador ve tarjetas con imagen, estado, categoría, sede y fecha de adquisición', async () => {
    await montar(['admin']);
    expect(el().querySelector('h1')!.textContent).toBe('Equipos');
    expect(el().textContent).toContain('Iron Valle · 2 equipos');
    const tarjetas = el().querySelectorAll('.equipo');
    expect(tarjetas).toHaveLength(2);
    expect(tarjetas[0].querySelector('img')!.getAttribute('src')).toBe('/img/equipos/cardio.svg');
    expect(tarjetas[0].textContent).toContain('Cardio · Sede Norte');
    expect(tarjetas[0].textContent).toContain('Cinta Pro');
    expect(tarjetas[0].textContent).toContain('Disponible');
    expect(tarjetas[0].textContent).toContain('Adquirido: 10/03/2025');
    expect(tarjetas[1].querySelector('img')!.getAttribute('src')).toBe('https://cdn/p.png');
    expect(tarjetas[1].textContent).toContain('En mantenimiento');
  });

  it('cada estado lleva su insignia con texto (nunca solo color)', async () => {
    await montar(['admin'], [cinta, prensa, caminadora, { ...cinta, id: 4, status: 'retired' }]);
    const insignias = Array.from(el().querySelectorAll('.equipo .nf-insignia'));
    expect(insignias.map((i) => i.textContent!.trim())).toEqual(['Disponible', 'En mantenimiento', 'Fuera de servicio', 'Dado de baja']);
    expect(insignias.map((i) => ['exito', 'aviso', 'alerta'].find((t) => i.classList.contains(t)) ?? '')).toEqual([
      'exito',
      'aviso',
      'alerta',
      ''
    ]);
  });

  it('los filtros por estado cuentan los equipos y filtran en el front sin volver a pedir la lista', async () => {
    await montar(['admin'], [cinta, prensa, caminadora]);
    expect(chips().map((c) => c.textContent!.trim())).toEqual([
      'Todos · 3',
      'Disponible · 1',
      'En mantenimiento · 1',
      'Fuera de servicio · 1',
      'Dado de baja · 0'
    ]);
    chips()[3].click();
    await estabilizar();
    http.expectNone({ method: 'GET', url: '/api/equipment?status=out_of_service' });
    expect(el().querySelectorAll('.equipo')).toHaveLength(1);
    expect(el().querySelector('.equipo')!.textContent).toContain('Caminadora #4');
    expect(chips()[3].getAttribute('aria-pressed')).toBe('true');
    chips()[4].click();
    await estabilizar();
    expect(el().querySelector('.nf-vacio')!.textContent).toContain('Ningún equipo tiene ese estado');
  });

  it('el filtro de sede se pide al servidor y los conteos siguen a la sede', async () => {
    await montar(['admin']);
    const select = el().querySelector<HTMLSelectElement>('select[name="filtroSede"]')!;
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    http.expectOne({ method: 'GET', url: '/api/equipment?branchId=3' }).flush([prensa]);
    await estabilizar();
    expect(chips()[0].textContent!.trim()).toBe('Todos · 1');
  });

  it('sin equipos invita a registrar el primero', async () => {
    await montar(['admin'], []);
    expect(el().querySelector('.nf-vacio')!.textContent).toContain('Registra el primero');
  });

  it('el Administrador registra un equipo en una sede', async () => {
    await montar(['admin'], []);
    el().querySelector<HTMLButtonElement>('.nf-cabecera button')!.click();
    await estabilizar();
    const nombre = el().querySelector<HTMLInputElement>('input[name="nombre"]')!;
    nombre.value = 'Remo';
    nombre.dispatchEvent(new Event('input'));
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/equipment' });
    expect(req.request.body).toEqual({
      branchId: 3, name: 'Remo', category: null, acquisitionDate: null, imageUrl: null, status: 'available'
    });
    req.flush(cinta);
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush([cinta]);
    await estabilizar();
    expect(el().querySelector('form')).toBeNull();
  });

  it('exige el nombre antes de llamar al servidor', async () => {
    await montar(['admin'], []);
    el().querySelector<HTMLButtonElement>('.nf-cabecera button')!.click();
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await estabilizar();
    http.expectNone({ method: 'POST', url: '/api/equipment' });
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('El nombre es obligatorio');
  });

  it('un 400 con campo (imagen) sale junto a ese campo', async () => {
    await montar(['admin'], []);
    el().querySelector<HTMLButtonElement>('.nf-cabecera button')!.click();
    await estabilizar();
    const poner = (nombre: string, valor: string) => {
      const c = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
      c.value = valor;
      c.dispatchEvent(new Event('input'));
    };
    poner('nombre', 'Remo');
    poner('imagen', 'ftp://malo');
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/equipment' }).flush(
      { code: 'VALIDATION_ERROR', field: 'imageUrl', message: 'La imagen debe empezar por https:// o /' },
      { status: 400, statusText: 'Bad Request' }
    );
    await estabilizar();
    const campo = el().querySelector('[name="imagen"]')!.closest('label')!;
    expect(campo.nextElementSibling!.textContent).toContain('debe empezar por https://');
    expect(el().querySelector('aside .nf-alerta')).toBeNull();
  });

  it('editar abre el panel con los datos y hace PUT', async () => {
    await montar(['admin']);
    el().querySelector<HTMLButtonElement>('.equipo button.editar')!.click();
    await estabilizar();
    expect(el().querySelector('#titulo-panel')!.textContent).toContain('Editar equipo');
    expect(el().querySelector<HTMLInputElement>('input[name="nombre"]')!.value).toBe('Cinta Pro');
    const nombre = el().querySelector<HTMLInputElement>('input[name="nombre"]')!;
    nombre.value = 'Cinta Pro 2';
    nombre.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PUT', url: '/api/equipment/1' });
    expect(req.request.body.name).toBe('Cinta Pro 2');
    req.flush(cinta);
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush([cinta, prensa]);
  });

  it('el panel recibe el foco, Escape lo cierra y el foco vuelve al botón Editar', async () => {
    await montar(['admin']);
    const editar = el().querySelector<HTMLButtonElement>('.equipo button.editar')!;
    editar.focus();
    editar.click();
    await estabilizar();
    fixture.detectChanges();
    expect(document.activeElement).toBe(el().querySelector('aside'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await estabilizar();
    expect(el().querySelector('aside')).toBeNull();
    expect(document.activeElement).toBe(editar);
  });

  it('«Cambiar estado» muestra el selector; pasar a mantenimiento se envía; dar de baja pide confirmación primero', async () => {
    await montar(['admin']);
    expect(el().querySelector('.equipo select')).toBeNull();
    el().querySelector<HTMLButtonElement>('.equipo button.cambiar')!.click();
    await estabilizar();
    const selector = el().querySelector<HTMLSelectElement>('.equipo select')!;
    expect(selector.getAttribute('aria-label')).toBe('Estado de Cinta Pro');
    selector.value = 'maintenance';
    selector.dispatchEvent(new Event('change'));
    http.expectOne({ method: 'PATCH', url: '/api/equipment/1/status' }).flush({ ...cinta, status: 'maintenance' });
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush([{ ...cinta, status: 'maintenance' }, prensa]);
    await estabilizar();

    el().querySelectorAll<HTMLButtonElement>('.equipo button.cambiar')[1].click();
    await estabilizar();
    const otra = el().querySelector<HTMLSelectElement>('.equipo select')!;
    otra.value = 'retired';
    otra.dispatchEvent(new Event('change'));
    await estabilizar();
    http.expectNone({ method: 'PATCH', url: '/api/equipment/2/status' });
    expect(el().querySelector('[role="alertdialog"]')!.textContent).toContain('definitivo');

    el().querySelector<HTMLButtonElement>('[role="alertdialog"] .nf-boton')!.click();
    http.expectOne({ method: 'PATCH', url: '/api/equipment/2/status' }).flush({ ...prensa, status: 'retired' });
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush([cinta, { ...prensa, status: 'retired' }]);
    await estabilizar();
    // El equipo dado de baja ya no ofrece cambiar de estado.
    expect(el().querySelectorAll('.equipo button.cambiar')).toHaveLength(1);
  });

  it('si el cambio de estado falla (EQUIPMENT_RETIRED), muestra el mensaje del API', async () => {
    await montar(['admin']);
    el().querySelector<HTMLButtonElement>('.equipo button.cambiar')!.click();
    await estabilizar();
    const selector = el().querySelector<HTMLSelectElement>('.equipo select')!;
    selector.value = 'maintenance';
    selector.dispatchEvent(new Event('change'));
    http.expectOne({ method: 'PATCH', url: '/api/equipment/1/status' }).flush(
      { code: 'EQUIPMENT_RETIRED', message: 'El equipo ya fue dado de baja' },
      { status: 409, statusText: 'Conflict' }
    );
    http.expectOne({ method: 'GET', url: '/api/equipment' }).flush([cinta, prensa]);
    await estabilizar();
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('ya fue dado de baja');
  });
});
