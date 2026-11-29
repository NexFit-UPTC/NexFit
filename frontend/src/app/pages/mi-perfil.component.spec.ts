import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../core/session.service';
import { MiPerfilComponent } from './mi-perfil.component';

const identity = {
  documentType: 'CC',
  documentNumber: '1049',
  firstName: 'Ana',
  lastName: 'Pérez',
  birthDate: '1995-03-10',
  email: 'ana@nexfit.test'
};
const afiliacion = (roles: string[]) => ({
  organizationId: 5,
  organizationName: 'Gimnasio Central',
  roles,
  phone: '3001234567',
  epsId: 2,
  epsName: 'Sanitas',
  emergencyContacts: [{ id: 1, fullName: 'Luis Pérez', relationship: 'Padre', phone: '3000000000', primary: true }]
});
const membresia = {
  id: 1,
  memberId: 7,
  memberName: 'Ana Pérez',
  planId: 3,
  planName: 'Mensual',
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  status: 'active',
  effectiveStatus: 'current',
  statusReason: null,
  statusChangedAt: null,
  createdAt: '2026-11-01T10:00:00Z'
};

describe('MiPerfilComponent', () => {
  let fixture: ComponentFixture<MiPerfilComponent>;
  let http: HttpTestingController;

  function montar(roles: string[]) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(SessionService).roles.set(roles);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MiPerfilComponent);
    fixture.detectChanges();
  }
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto);

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('el Cliente ve en Datos su identidad, EPS y contactos', async () => {
    montar(['client']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['client']) });
    await estabilizar();
    http.expectOne({ method: 'GET', url: '/api/memberships' }).flush([membresia]);
    await estabilizar();
    const texto = el().textContent!;
    expect(texto).toContain('Ana Pérez');
    expect(texto).toContain('ana@nexfit.test');
    expect(texto).toContain('Gimnasio Central');
    expect(texto).toContain('Sanitas');
    expect(texto).toContain('Luis Pérez');
    expect(el().querySelectorAll('[role="tab"]')).toHaveLength(4);
    expect(el().querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Datos');
    expect(texto).not.toContain('Mensual');
  });

  describe('datos de salud pendientes (NEX-155)', () => {
    const sinSalud = { ...afiliacion(['client']), epsId: null, epsName: null, emergencyContacts: [] };

    async function abrirPerfil(affiliation: object, roles = ['client']) {
      montar(roles);
      http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation });
      await estabilizar();
      if (roles.includes('client')) http.expectOne({ method: 'GET', url: '/api/memberships' }).flush([]);
      await estabilizar();
    }

    it('al Cliente sin EPS ni contacto se lo dice y ofrece completarlos, sin guiones vacíos', async () => {
      await abrirPerfil(sinSalud);

      const aviso = el().querySelector('[data-testid="datos-pendientes"]')!;
      expect(aviso.textContent).toContain('Te falta registrar tu EPS y tu contacto de emergencia');
      expect(el().textContent).toContain('Sin registrar');
      expect(el().textContent).toContain('Sin contacto de emergencia registrado');
      expect(el().textContent).not.toContain('—');
    });

    it('«Completar ahora» abre el formulario con una fila de contacto lista y guarda EPS y contacto', async () => {
      await abrirPerfil(sinSalud);

      boton('Completar ahora')!.click();
      http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([{ id: 2, name: 'Sanitas' }]);
      await estabilizar();
      expect(el().querySelector('[data-testid="datos-pendientes"]')).toBeNull();
      const campo = (rotulo: string) =>
        Array.from(el().querySelectorAll<HTMLLabelElement>('form label')).filter((l) => l.firstChild?.textContent?.trim() === rotulo).at(-1)?.querySelector<HTMLInputElement>('input') ?? null;
      expect(campo('Nombre')).not.toBeNull();

      const escribir = (rotulo: string, valor: string) => {
        const input = campo(rotulo)!;
        input.value = valor;
        input.dispatchEvent(new Event('input'));
      };
      const eps = el().querySelector<HTMLSelectElement>('select[name="epsId"]')!;
      eps.value = eps.options[eps.options.length - 1].value;
      eps.dispatchEvent(new Event('change'));
      escribir('Nombre', 'Marta Gómez');
      escribir('Parentesco', 'Madre');
      escribir('Teléfono', '3112223344');
      const consentimiento = el().querySelector<HTMLInputElement>('input[name="healthConsent"]')!;
      consentimiento.click();
      await estabilizar();
      el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
      const req = http.expectOne({ method: 'PATCH', url: '/api/me' });
      expect(req.request.body).toEqual({
        phone: '3001234567',
        epsId: 2,
        healthConsent: true,
        emergencyContacts: [{ fullName: 'Marta Gómez', relationship: 'Madre', phone: '3112223344', primary: true }]
      });
      req.flush({ identity, affiliation: afiliacion(['client']) });
      await estabilizar();
      expect(el().querySelector('[data-testid="datos-pendientes"]')).toBeNull();
      expect(el().textContent).toContain('Sanitas');
    });

    it('una fila de contacto vacía no se envía', async () => {
      await abrirPerfil({ ...sinSalud, emergencyContacts: [] });

      boton('Completar ahora')!.click();
      http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([{ id: 2, name: 'Sanitas' }]);
      await estabilizar();
      el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
      const req = http.expectOne({ method: 'PATCH', url: '/api/me' });
      expect(req.request.body).toEqual({ phone: '3001234567' });
      req.flush({ message: 'x' }, { status: 400, statusText: 'Bad Request' });
    });

    it('con solo uno de los dos pendientes dice cuál falta', async () => {
      await abrirPerfil({ ...afiliacion(['client']), emergencyContacts: [] });

      expect(el().querySelector('[data-testid="datos-pendientes"]')?.textContent).toContain('Te falta registrar tu contacto de emergencia.');
      expect(el().querySelector('[data-testid="datos-pendientes"]')?.textContent).not.toContain('tu EPS');
    });

    it('si los datos están completos, o es personal, no aparece el aviso', async () => {
      await abrirPerfil(afiliacion(['client']));
      expect(el().querySelector('[data-testid="datos-pendientes"]')).toBeNull();
    });

    it('el personal no ve el aviso aunque no tenga EPS', async () => {
      await abrirPerfil({ ...sinSalud, roles: ['staff'] }, ['staff']);
      expect(el().querySelector('[data-testid="datos-pendientes"]')).toBeNull();
    });
  });

  it('el Cliente ve su membresía y sus pagos en la pestaña Membresía y pagos', async () => {
    montar(['client']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['client']) });
    await estabilizar();
    http.expectOne({ method: 'GET', url: '/api/memberships' }).flush([membresia]);
    await estabilizar();
    boton('Membresía y pagos')!.click();
    await estabilizar();
    http.expectOne((r) => r.url === '/api/payments').flush({ items: [], total: 0, completedTotal: 0, page: 0, size: 20 });
    await estabilizar();
    expect(el().textContent).toContain('Mensual');
    expect(el().textContent).toContain('Vigente');
    expect(el().textContent).toContain('Mis pagos');
    expect(el().querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Membresía y pagos');
  });

  it('el Cliente cambia a Apariencia y a Contraseña sin salir del perfil', async () => {
    montar(['client']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['client']) });
    await estabilizar();
    http.expectOne({ method: 'GET', url: '/api/memberships' }).flush([membresia]);
    await estabilizar();
    boton('Apariencia')!.click();
    await estabilizar();
    expect(el().textContent).toContain('Color de acento');
    expect(el().querySelectorAll('h1')).toHaveLength(1);
    boton('Contraseña')!.click();
    await estabilizar();
    expect(el().querySelector('#actual')).not.toBeNull();
    expect(el().querySelectorAll('h1')).toHaveLength(1);
  });

  it('el personal no ve EPS ni membresías y no consulta /memberships', async () => {
    montar(['staff']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['staff']) });
    await estabilizar();
    expect(el().textContent).not.toContain('Sanitas');
    expect(el().textContent).not.toContain('Mi membresía');
    http.verify();
  });

  it('el personal edita solo el teléfono', async () => {
    montar(['staff']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['staff']) });
    await estabilizar();
    boton('Editar mis datos')!.click();
    await estabilizar();
    const phone = el().querySelector<HTMLInputElement>('input[name="phone"]')!;
    phone.value = '3119998888';
    phone.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/me' });
    expect(req.request.body).toEqual({ phone: '3119998888' });
    req.flush({ identity, affiliation: { ...afiliacion(['staff']), phone: '3119998888' } });
    await estabilizar();
    expect(el().textContent).toContain('3119998888');
    expect(el().textContent).toContain('Tus datos se actualizaron');
  });

  it('el Cliente edita teléfono, EPS y contactos; muestra el rechazo del servidor', async () => {
    montar(['client']);
    http.expectOne({ method: 'GET', url: '/api/me' }).flush({ identity, affiliation: afiliacion(['client']) });
    await estabilizar();
    http.expectOne({ method: 'GET', url: '/api/memberships' }).flush([]);
    boton('Editar mis datos')!.click();
    http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([{ id: 2, name: 'Sanitas' }, { id: 3, name: 'Nueva EPS' }]);
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/me' });
    expect(req.request.body).toEqual({
      phone: '3001234567',
      epsId: 2,
      healthConsent: false,
      emergencyContacts: [{ fullName: 'Luis Pérez', relationship: 'Padre', phone: '3000000000', primary: true }]
    });
    req.flush({ message: 'La EPS requiere autorización para tratar tus datos de salud' }, { status: 400, statusText: 'Bad Request' });
    await estabilizar();
    expect(el().textContent).toContain('autorización');
  });
});
