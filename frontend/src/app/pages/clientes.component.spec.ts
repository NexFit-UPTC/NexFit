import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ClientesComponent } from './clientes.component';

const laura = {
  memberId: 5,
  documentType: 'CC',
  documentNumber: '1010',
  firstName: 'Laura',
  lastName: 'Gómez',
  active: true,
  membershipStatus: 'active',
  membershipEndDate: '2099-12-15'
};
const pedro = {
  ...laura,
  memberId: 6,
  documentNumber: '2020',
  firstName: 'Pedro',
  lastName: 'Ramírez',
  active: false,
  membershipStatus: null,
  membershipEndDate: null
};
const vencido = { ...laura, memberId: 7, firstName: 'Ana', lastName: 'Mora', membershipStatus: 'expired' };

function pagina(content: object[], page = 0, totalPages = 1) {
  return { content, page, size: 20, totalElements: content.length, totalPages };
}

const detalle = {
  ...laura,
  email: 'laura@nexfit.test',
  birthDate: '1995-04-02',
  joinedAt: '2026-10-01T15:00:00Z',
  membership: { status: 'active', planName: 'Mensual', startDate: '2026-11-15', endDate: '2026-12-15' },
  phone: '3001234567',
  epsId: 3,
  epsName: 'Sanitas',
  privacyAcceptedAt: '2026-10-01T15:00:00Z',
  healthConsentAt: '2026-10-02T09:00:00Z',
  privacyPolicyVersion: '0.1-borrador',
  healthConsentVersion: '0.1-borrador',
  emergencyContacts: [{ id: 1, fullName: 'Luis Gómez', relationship: 'Padre', phone: '3009999999', primary: true }]
};

const politica = {
  version: '0.1-borrador',
  effectiveDate: '2026-10-18',
  status: 'borrador',
  privacyText: 'Política de tratamiento de datos personales (texto completo).',
  healthText: 'Autorización expresa para datos de salud (texto completo).'
};

const PLANES = [
  { id: 1, name: 'Mensual', description: null, price: 89000, durationDays: 30, benefits: null, active: true },
  { id: 2, name: 'Trimestral', description: null, price: 240000, durationDays: 90, benefits: null, active: true }
];

describe('ClientesComponent', () => {
  let fixture: ComponentFixture<ClientesComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClientesComponent);
    fixture.detectChanges();
  });
  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;

  async function refrescar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function pedirListado() {
    return http.expectOne((r) => r.method === 'GET' && r.url === '/api/clients');
  }

  async function cargar(cuerpo: object = pagina([laura, pedro, vencido])) {
    pedirListado().flush(cuerpo);
    await refrescar();
  }

  function escribir(nombre: string, valor: string) {
    const campo = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
  }

  function marcar(nombre: string, valor: boolean) {
    const campo = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    campo.checked = valor;
    campo.dispatchEvent(new Event('change'));
  }

  function elegir(nombre: string, indice: number) {
    const campo = el().querySelector<HTMLSelectElement>(`[name="${nombre}"]`)!;
    campo.selectedIndex = indice;
    campo.dispatchEvent(new Event('change'));
  }

  function boton(texto: string): HTMLButtonElement {
    return Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.trim() === texto)!;
  }

  async function abrirRegistro() {
    boton('Afiliar cliente').click();
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([
      { id: 3, name: 'Sanitas' },
      { id: 4, name: 'Sura' }
    ]);
    http.expectOne({ method: 'GET', url: '/api/legal/policy' }).flush(politica);
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush(PLANES);
    await refrescar();
  }

  async function abrirRegistroSinPolitica() {
    boton('Afiliar cliente').click();
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([
      { id: 3, name: 'Sanitas' },
      { id: 4, name: 'Sura' }
    ]);
    http.expectOne({ method: 'GET', url: '/api/legal/policy' }).flush(null, { status: 500, statusText: 'Error' });
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush(PLANES);
    await refrescar();
  }

  /** Paso 1 (documento) y paso 2 (afiliación): al terminar queda en el paso 3, Plan y pago. */
  async function llenarRegistro() {
    escribir('documentNumber', '3030');
    await refrescar();
    boton('Continuar').click();
    await refrescar();
    escribir('firstName', 'Camila');
    escribir('lastName', 'Rojas');
    escribir('birthDate', '1999-05-06');
    escribir('email', 'camila@nexfit.test');
    escribir('phone', '3101234567');
    elegir('epsId', 2);
    escribir('contactoNombre', 'Marta Rojas');
    escribir('contactoParentesco', 'Madre');
    escribir('contactoTelefono', '3205550000');
    marcar('healthConsent', true);
    marcar('privacyAccepted', true);
    await refrescar();
    boton('Continuar').click();
    await refrescar();
  }

  function enviar() {
    el().querySelector('form:not([role="search"])')!.dispatchEvent(new Event('submit'));
  }

  // ---- listado y búsqueda ----------------------------------------------------------------

  it('al abrir carga la primera página sin filtros', async () => {
    const req = pedirListado();
    expect(req.request.params.get('page')).toBe('0');
    expect(req.request.params.get('size')).toBe('20');
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.has('active')).toBe(false);
    req.flush(pagina([]));
  });

  it('muestra nombre, documento, afiliación y membresía en español', async () => {
    await cargar();
    const filas = el().querySelectorAll('tbody tr');
    expect(filas).toHaveLength(3);
    expect(filas[0].textContent).toContain('Laura Gómez');
    expect(filas[0].textContent).toContain('CC 1010');
    expect(filas[0].textContent).toContain('Activa');
    expect(filas[0].textContent).toContain('Vigente');
    expect(filas[0].textContent).toContain('15/12/2099');
    expect(filas[1].textContent).toContain('Inactiva');
    expect(filas[1].textContent).toContain('Sin plan');
    expect(filas[2].textContent).toContain('Vencida');
  });

  it('sin resultados muestra el aviso', async () => {
    await cargar(pagina([]));
    expect(el().textContent).toContain('No hay clientes que coincidan');
  });

  it('buscar envía el texto y el estado de la afiliación desde la primera página', async () => {
    await cargar();
    escribir('q', '  laura ');
    elegir('estado', 1);
    el().querySelector('form[role="search"]')!.dispatchEvent(new Event('submit'));

    const req = pedirListado();
    expect(req.request.params.get('q')).toBe('laura');
    expect(req.request.params.get('active')).toBe('true');
    expect(req.request.params.get('page')).toBe('0');
    req.flush(pagina([laura]));
  });

  it('la paginación conserva los filtros de la última búsqueda y no lo que se esté escribiendo', async () => {
    await cargar();
    escribir('q', 'laura');
    el().querySelector('form[role="search"]')!.dispatchEvent(new Event('submit'));
    pedirListado().flush(pagina([laura], 0, 3));
    await refrescar();

    escribir('q', 'otra cosa sin buscar');
    boton('Siguiente').click();

    const req = pedirListado();
    expect(req.request.params.get('q')).toBe('laura');
    expect(req.request.params.get('page')).toBe('1');
    req.flush(pagina([laura], 1, 3));
    await refrescar();
    expect(el().textContent).toContain('página 2 de 3');
    expect(boton('Anterior').disabled).toBe(false);
  });

  it('en la primera y última página se desactivan Anterior y Siguiente', async () => {
    await cargar(pagina([laura], 0, 1));
    expect(boton('Anterior').disabled).toBe(true);
    expect(boton('Siguiente').disabled).toBe(true);
  });

  it('si el listado falla, muestra el mensaje de la API', async () => {
    pedirListado().flush({ code: 'ACCESS_DENIED', message: 'Solo Staff y Administrador' }, { status: 403, statusText: 'x' });
    await refrescar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Solo Staff y Administrador');
  });

  // ---- detalle ---------------------------------------------------------------------------------

  it('ver muestra EPS, contactos y membresía, y se puede cerrar', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne({ method: 'GET', url: '/api/clients/5' }).flush(detalle);
    await refrescar();

    const texto = el().textContent!;
    expect(texto).toContain('laura@nexfit.test');
    expect(texto).toContain('Sanitas');
    expect(texto).toContain('Luis Gómez (Padre)');
    expect(texto).toContain('Vigente · Mensual');
    expect(texto).toContain('02/04/1995');
    expect(texto).toContain('queda registrado en auditoría');

    boton('Cerrar').click();
    fixture.detectChanges();
    expect(el().textContent).not.toContain('Sanitas');
  });

  it('el detalle muestra la versión y la fecha de cada aceptación', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne({ method: 'GET', url: '/api/clients/5' }).flush(detalle);
    await refrescar();

    const texto = el().textContent!;
    expect(texto).toContain('Aceptó la política (versión 0.1-borrador) el 01/10/2026');
    expect(texto).toContain('Aceptó la política (versión 0.1-borrador) el 02/10/2026');
  });

  it('el detalle de una afiliación anterior indica versión no registrada', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http
      .expectOne({ method: 'GET', url: '/api/clients/5' })
      .flush({ ...detalle, privacyAcceptedAt: null, healthConsentAt: null, privacyPolicyVersion: null, healthConsentVersion: null });
    await refrescar();

    expect(el().textContent).toContain('versión no registrada (anterior a NEX-115)');
  });

  it('si el detalle falla, muestra el mensaje', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne('/api/clients/5').flush({ message: 'Cliente no encontrado' }, { status: 404, statusText: 'x' });
    await refrescar();
    expect(el().textContent).toContain('Cliente no encontrado');
  });

  // ---- registro ---------------------------------------------------------------------------------

  it('registrar abre el formulario con las EPS del catálogo y contacto de emergencia obligatorio', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    boton('Continuar').click();
    await refrescar();
    const opciones = Array.from(el().querySelectorAll('select[name="epsId"] option')).map((o) => o.textContent?.trim());
    expect(opciones).toEqual(['Selecciona una EPS', 'Sanitas', 'Sura']);
    expect(el().textContent).toContain('Contacto de emergencia (obligatorio)');
  });

  it('registrar un cliente nuevo: POST con todos los datos y muestra la contraseña temporal una sola vez', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();

    const req = http.expectOne({ method: 'POST', url: '/api/clients' });
    expect(req.request.body).toEqual({
      documentType: 'CC',
      documentNumber: '3030',
      firstName: 'Camila',
      lastName: 'Rojas',
      birthDate: '1999-05-06',
      email: 'camila@nexfit.test',
      phone: '3101234567',
      epsId: 4,
      emergencyContact: { fullName: 'Marta Rojas', relationship: 'Madre', phone: '3205550000' },
      healthConsent: true,
      privacyAccepted: true
    });
    req.flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-123-abc' }, { status: 201, statusText: 'Created' });
    pedirListado().flush(pagina([laura]));
    await refrescar();

    expect(el().querySelector('[role="status"]')?.textContent).toContain('Temp-123-abc');
    expect(el().querySelector('form:not([role="search"])')).toBeNull();
    boton('Ya la copié').click();
    fixture.detectChanges();
    expect(el().textContent).not.toContain('Temp-123-abc');
  });

  it('afiliar a una persona que ya existía (200) no muestra contraseña', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();

    http.expectOne({ method: 'POST', url: '/api/clients' }).flush({ userId: 9, memberId: 41, firstName: 'Camila', lastName: 'Rojas' });
    pedirListado().flush(pagina([laura]));
    await refrescar();

    expect(el().querySelector('[role="status"]')?.textContent).toContain('Camila Rojas ya tenía cuenta');
    expect(el().textContent).not.toContain('Contraseña temporal');
  });

  it('un error de campo se muestra bajo ese campo y el formulario queda abierto', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();

    http
      .expectOne({ method: 'POST', url: '/api/clients' })
      .flush({ code: 'VALIDATION_ERROR', field: 'epsId', message: 'La EPS es obligatoria' }, { status: 400, statusText: 'x' });
    await refrescar();

    expect(el().textContent).toContain('La EPS es obligatoria');
    expect(el().querySelector('select[name="epsId"]')).not.toBeNull(); // volvió al paso de afiliación
    expect(el().querySelector('form:not([role="search"])')).not.toBeNull();
  });

  it('el error del contacto de emergencia se muestra en su bloque', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();

    http
      .expectOne({ method: 'POST', url: '/api/clients' })
      .flush(
        { code: 'VALIDATION_ERROR', field: 'emergencyContact', message: 'El contacto de emergencia es obligatorio' },
        { status: 400, statusText: 'x' }
      );
    await refrescar();

    expect(el().querySelector('fieldset [role="alert"]')?.textContent).toContain('contacto de emergencia es obligatorio');
  });

  it('un conflicto sin campo (409) se muestra como mensaje general', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();

    http
      .expectOne({ method: 'POST', url: '/api/clients' })
      .flush({ message: 'La persona ya es miembro de este gimnasio' }, { status: 409, statusText: 'x' });
    await refrescar();

    expect(el().querySelector('.nf-alerta[role="alert"]')?.textContent).toContain('ya es miembro de este gimnasio');
  });

  it('al abrir el registro muestra el texto de la política con versión, fecha y estado borrador', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    boton('Continuar').click();
    await refrescar();

    const texto = el().textContent!;
    expect(texto).toContain('versión 0.1-borrador');
    expect(texto).toContain('18/10/2026');
    expect(texto).toContain('borrador, no vigente');
    expect(texto).toContain('Política de tratamiento de datos personales (texto completo).');
    expect(texto).toContain('Autorización expresa para datos de salud (texto completo).');
  });

  it('si la política no carga, avisa y no deja registrar', async () => {
    await cargar();
    await abrirRegistroSinPolitica();

    escribir('documentNumber', '3030');
    boton('Continuar').click();
    await refrescar();
    expect(el().textContent).toContain('No se pudo cargar la política vigente');
    expect(boton('Continuar').disabled).toBe(true);
    enviar();
    await refrescar();
    http.expectNone({ method: 'POST', url: '/api/clients' });
  });

  it('si el catálogo de EPS no carga, avisa', async () => {
    await cargar();
    boton('Afiliar cliente').click();
    fixture.detectChanges();
    http.expectOne('/api/health-insurance-providers').flush(null, { status: 500, statusText: 'x' });
    await refrescar();
    expect(el().textContent).toContain('No se pudo cargar el catálogo de EPS');
  });

  it('cancelar cierra el formulario sin enviar nada', async () => {
    await cargar();
    await abrirRegistro();
    boton('Cancelar').click();
    fixture.detectChanges();
    expect(el().querySelector('form:not([role="search"])')).toBeNull();
    http.expectNone({ method: 'POST', url: '/api/clients' });
  });

  // ---- ¿la persona ya existe? -------------------------------------------------------------------

  it('buscar por documento exige confirmar la verificación y la presencia', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    await refrescar();
    expect(boton('Buscar por documento').disabled).toBe(true);

    marcar('documentoVerificado', true);
    await refrescar();
    expect(boton('Buscar por documento').disabled).toBe(true);

    marcar('personaPresente', true);
    await refrescar();
    expect(boton('Buscar por documento').disabled).toBe(false);
  });

  it('si la persona existe, lo indica; si no, avisa que se creará una cuenta', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    marcar('documentoVerificado', true);
    marcar('personaPresente', true);
    await refrescar();

    boton('Buscar por documento').click();
    const req = http.expectOne((r) => r.url === '/api/clients/search');
    expect(req.request.params.get('documentType')).toBe('CC');
    expect(req.request.params.get('documentNumber')).toBe('3030');
    expect(req.request.params.get('documentVerified')).toBe('true');
    expect(req.request.params.get('personPresent')).toBe('true');
    req.flush({ firstName: 'Camila', lastName: 'Rojas' });
    await refrescar();
    expect(el().textContent).toContain('Ya existe: Camila Rojas');

    boton('Buscar por documento').click();
    http.expectOne((r) => r.url === '/api/clients/search').flush({ message: 'Persona no encontrada' }, { status: 404, statusText: 'x' });
    await refrescar();
    expect(el().textContent).toContain('No existe: se creará una cuenta nueva');
    expect(el().textContent).not.toContain('Ya existe');
  });

  it('un error al buscar la persona se muestra', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    marcar('documentoVerificado', true);
    marcar('personaPresente', true);
    await refrescar();

    boton('Buscar por documento').click();
    http
      .expectOne((r) => r.url === '/api/clients/search')
      .flush({ code: 'ACCESS_DENIED', message: 'La búsqueda de personas solo está permitida para Staff' }, { status: 403, statusText: 'x' });
    await refrescar();

    expect(el().textContent).toContain('solo está permitida para Staff');
  });

  // ---- afiliación en tres pasos ------------------------------------------------------------------

  it('el paso 1 exige el documento y no avanza sin él', async () => {
    await cargar();
    await abrirRegistro();
    boton('Continuar').click();
    await refrescar();
    expect(el().textContent).toContain('Escribe el número de documento.');
    expect(el().querySelector('[name="firstName"]')).toBeNull();
    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain('Buscar');
  });

  it('el paso 2 pide EPS, contacto de emergencia y autorizaciones junto a cada campo (RN-25)', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    boton('Continuar').click();
    await refrescar();
    boton('Continuar').click();
    await refrescar();
    const textos = Array.from(el().querySelectorAll('.nf-error-campo')).map((n) => n.textContent);
    expect(textos).toContain('Selecciona la EPS.');
    expect(textos).toContain('Completa nombre, parentesco y teléfono del contacto de emergencia.');
    expect(textos).toContain('Se necesita la autorización de datos de salud.');
    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain('Afiliación');
    http.expectNone({ method: 'POST', url: '/api/clients' });
  });

  it('Atrás conserva lo escrito', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    boton('Atrás').click();
    await refrescar();
    await refrescar();
    expect(el().querySelector<HTMLInputElement>('[name="firstName"]')?.value).toBe('Camila');
  });

  it('afilia y contrata el plan con el pago: primero POST /clients y luego POST /memberships', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    elegir('planId', 2);
    elegir('metodo', 1);
    await refrescar();
    expect(boton('Afiliar y contratar')).toBeDefined();
    enviar();
    http.expectOne({ method: 'POST', url: '/api/clients' }).flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-123-abc' }, { status: 201, statusText: 'Created' });
    const contrato = http.expectOne({ method: 'POST', url: '/api/memberships' });
    expect(contrato.request.body).toEqual({ memberId: 40, planId: 2, payment: { method: 'card', status: 'completed' } });
    contrato.flush({ membership: {}, payment: {} }, { status: 201, statusText: 'Created' });
    pedirListado().flush(pagina([laura]));
    await refrescar();
    expect(el().querySelector('[role="status"]')?.textContent).toContain('Temp-123-abc');
    expect(el().textContent).toContain('Plan contratado: Trimestral');
  });

  it('un pago pendiente se envía como pendiente', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    elegir('planId', 1);
    await refrescar();
    const pendiente = el().querySelectorAll<HTMLInputElement>('input[name="pagoAhora"]')[1];
    pendiente.checked = true;
    pendiente.dispatchEvent(new Event('change'));
    await refrescar();
    enviar();
    http.expectOne({ method: 'POST', url: '/api/clients' }).flush({ userId: 9, memberId: 41, firstName: 'Camila', lastName: 'Rojas' });
    expect(http.expectOne({ method: 'POST', url: '/api/memberships' }).request.body.payment).toEqual({ method: 'cash', status: 'pending' });
  });

  it('si la contratación falla, el cliente ya quedó afiliado: reintenta solo la contratación', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    elegir('planId', 1);
    await refrescar();
    enviar();
    http.expectOne({ method: 'POST', url: '/api/clients' }).flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-123-abc' }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'POST', url: '/api/memberships' }).flush({ message: 'El plan ya no está disponible' }, { status: 409, statusText: 'x' });
    await refrescar();
    expect(el().textContent).toContain('ya tiene afiliación, pero no se pudo contratar el plan: El plan ya no está disponible');
    expect(el().textContent).toContain('Temp-123-abc');

    boton('Reintentar contratación').click();
    http.expectNone({ method: 'POST', url: '/api/clients' });
    http.expectOne({ method: 'POST', url: '/api/memberships' }).flush({ membership: {}, payment: null }, { status: 201, statusText: 'Created' });
    pedirListado().flush(pagina([laura]));
    await refrescar();
    expect(el().textContent).toContain('Cliente registrado');
  });

  it('terminar sin plan entrega la contraseña temporal', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    elegir('planId', 1);
    await refrescar();
    enviar();
    http.expectOne({ method: 'POST', url: '/api/clients' }).flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-123-abc' }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'POST', url: '/api/memberships' }).flush({ message: 'Sin cupo' }, { status: 409, statusText: 'x' });
    await refrescar();
    boton('Terminar sin plan').click();
    pedirListado().flush(pagina([laura]));
    await refrescar();
    expect(el().querySelector('[role="status"]')?.textContent).toContain('Temp-123-abc');
    expect(el().querySelector('aside')).toBeNull();
  });

  it('un 409 con campo (si el API lo envía) por correo repetido vuelve al paso 2 y se muestra junto al correo', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();
    http
      .expectOne({ method: 'POST', url: '/api/clients' })
      .flush({ code: 'EMAIL_TAKEN', field: 'email', message: 'Ese correo ya está registrado' }, { status: 409, statusText: 'x' });
    await refrescar();
    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain('Afiliación');
    expect(el().querySelector('#email')?.parentElement?.textContent).toContain('Ese correo ya está registrado');
  });

  it('un 409 con campo (si el API lo envía) por documento repetido vuelve al paso 1 y se muestra junto al documento', async () => {
    await cargar();
    await abrirRegistro();
    await llenarRegistro();
    enviar();
    http
      .expectOne({ method: 'POST', url: '/api/clients' })
      .flush({ code: 'DOCUMENT_TAKEN', field: 'documentNumber', message: 'Ese documento ya está registrado' }, { status: 409, statusText: 'x' });
    await refrescar();
    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain('Buscar');
    expect(el().querySelector('#documentNumber')?.parentElement?.textContent).toContain('Ese documento ya está registrado');
  });

  // ---- renovar y contratar -----------------------------------------------------------------------

  it('ofrece Renovar a la vencida y Contratar a quien no tiene plan, pero no a la vigente lejana', async () => {
    await cargar(pagina([laura, { ...pedro, active: true }, vencido]));
    const filas = el().querySelectorAll('tbody tr');
    expect(filas[0].querySelector('.renovar')).toBeNull();
    expect(filas[1].querySelector('.renovar')?.textContent).toContain('Contratar');
    expect(filas[2].querySelector('.renovar')?.textContent).toContain('Renovar');
  });

  it('marca «Por vencer» a la vigente que vence en una semana o menos', async () => {
    const pronto = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await cargar(pagina([{ ...laura, membershipEndDate: pronto }]));
    expect(el().querySelector('tbody tr')?.textContent).toContain('Por vencer');
    expect(el().querySelector('tbody tr .renovar')?.textContent).toContain('Renovar');
  });

  it('renueva la membresía más reciente con el plan elegido y el pago', async () => {
    await cargar(pagina([vencido]));
    el().querySelector<HTMLButtonElement>('.renovar')!.click();
    http.expectOne((r) => r.url === '/api/membership-plans').flush(PLANES);
    http
      .expectOne((r) => r.url === '/api/memberships' && r.params.get('memberId') === '7')
      .flush([
        { id: 3, memberId: 7, planName: 'Antiguo', endDate: '2025-01-01', effectiveStatus: 'expired' },
        { id: 4, memberId: 7, planName: 'Mensual', endDate: '2026-05-01', effectiveStatus: 'expired' }
      ]);
    await refrescar();
    expect(el().querySelector('#titulo-renovar')?.textContent).toContain('Renovar membresía');
    expect(el().textContent).toContain('Mismo plan (Mensual)');
    elegir('renovarPlan', 2);
    await refrescar();
    el().querySelector('aside form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/memberships/4/renew' });
    expect(req.request.body).toEqual({ planId: 2, payment: { method: 'cash', status: 'completed' } });
    req.flush({ membership: {}, payment: {} }, { status: 201, statusText: 'Created' });
    pedirListado().flush(pagina([laura]));
    await refrescar();
    expect(el().querySelector('aside')).toBeNull();
  });

  it('contrata un plan a quien no tenía membresía y exige elegirlo', async () => {
    await cargar(pagina([{ ...pedro, active: true }]));
    el().querySelector<HTMLButtonElement>('.renovar')!.click();
    http.expectOne((r) => r.url === '/api/membership-plans').flush(PLANES);
    http.expectOne((r) => r.url === '/api/memberships').flush([]);
    await refrescar();
    expect(el().querySelector('#titulo-renovar')?.textContent).toContain('Contratar plan');
    el().querySelector('aside form')!.dispatchEvent(new Event('submit'));
    await refrescar();
    expect(el().textContent).toContain('Selecciona el plan.');
    elegir('renovarPlan', 1);
    await refrescar();
    el().querySelector('aside form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/memberships' });
    expect(req.request.body).toMatchObject({ memberId: 6, planId: 1 });
    req.flush({ membership: {}, payment: null }, { status: 201, statusText: 'Created' });
    pedirListado().flush(pagina([laura]));
  });

  it('muestra el error del servidor al renovar', async () => {
    await cargar(pagina([vencido]));
    el().querySelector<HTMLButtonElement>('.renovar')!.click();
    http.expectOne((r) => r.url === '/api/membership-plans').flush(PLANES);
    http.expectOne((r) => r.url === '/api/memberships').flush([{ id: 4, memberId: 7, planName: 'Mensual', endDate: '2026-05-01', effectiveStatus: 'expired' }]);
    await refrescar();
    el().querySelector('aside form')!.dispatchEvent(new Event('submit'));
    http.expectOne('/api/memberships/4/renew').flush({ message: 'La membresía no se puede renovar' }, { status: 409, statusText: 'x' });
    await refrescar();
    expect(el().querySelector('aside .nf-alerta')?.textContent).toContain('La membresía no se puede renovar');
  });

  it('el detalle ofrece asignar entrenador sin salir de la función', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne('/api/clients/5').flush(detalle);
    await refrescar();
    const enlace = el().querySelector('aside a[href^="/alumnos"]')!;
    expect(enlace.textContent).toContain('Asignar entrenador');
    expect(enlace.getAttribute('href')).toContain('cliente=' + detalle.memberId);
  });

  it('G01: con userId en la ficha, «Dar contraseña temporal» pide confirmar y muestra la clave una sola vez', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne('/api/clients/5').flush({ ...detalle, userId: 77 });
    await refrescar();
    boton('Dar contraseña temporal').click();
    await refrescar();
    boton('Sí, cerrar sus sesiones y crear la clave').click();
    http.expectOne({ method: 'POST', url: '/api/auth/users/77/password-reset' }).flush({ temporaryPassword: 'Tmp-Clave-123' });
    await refrescar();
    expect(el().querySelector('.temporal code')?.textContent).toBe('Tmp-Clave-123');
    boton('Ya la copié').click();
    await refrescar();
    expect(el().textContent).not.toContain('Tmp-Clave-123');
  });

  it('G17: el texto legal en markdown se muestra sin marcadores', () => {
    const c = fixture.componentInstance as unknown as { textoLegible(t: string): string };
    expect(c.textoLegible('## 2. Parte A\nTexto **importante** aquí')).toBe('2. Parte A\nTexto importante aquí');
  });

  it('G01: sin userId en la ficha no se ofrece el botón', async () => {
    await cargar();
    el().querySelector<HTMLButtonElement>('.ver')!.click();
    http.expectOne('/api/clients/5').flush(detalle);
    await refrescar();
    expect(el().textContent).not.toContain('Dar contraseña temporal');
  });

  it('G03: una búsqueda sin resultados avisa «¿Se registró sola?» y lleva a Afiliar cliente', async () => {
    await cargar(pagina([]));
    expect(el().textContent).toContain('¿Se registró sola?');
    el().querySelector<HTMLButtonElement>('.aviso-registro button')!.click();
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/health-insurance-providers' }).flush([]);
    http.expectOne({ method: 'GET', url: '/api/legal/policy' }).flush(politica);
    http.expectOne({ method: 'GET', url: '/api/membership-plans' }).flush(PLANES);
    await refrescar();
    expect(el().querySelector('input[name="documentNumber"]')).not.toBeNull();
  });

  it('G03: al encontrar a la persona en el paso 1 se precargan nombre y apellido', async () => {
    await cargar();
    await abrirRegistro();
    escribir('documentNumber', '3030');
    marcar('documentoVerificado', true);
    marcar('personaPresente', true);
    await refrescar();
    boton('Buscar por documento').click();
    http.expectOne((r) => r.url === '/api/clients/search').flush({ firstName: 'Camila', lastName: 'Rojas' });
    await refrescar();
    boton('Continuar').click();
    await refrescar();
    expect(el().querySelector<HTMLInputElement>('input[name="firstName"]')!.value).toBe('Camila');
    expect(el().querySelector<HTMLInputElement>('input[name="lastName"]')!.value).toBe('Rojas');
  });
});
