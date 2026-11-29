import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionService } from '../core/session.service';
import { PersonalComponent } from './personal.component';

const entrenador = {
  memberId: 11,
  userId: 21,
  documentType: 'CC',
  documentNumber: '1010',
  firstName: 'Laura',
  lastName: 'Ríos',
  birthDate: '1995-04-02',
  email: 'laura@nexfit.test',
  active: true,
  roles: ['trainer'],
  trainerProfile: { specialty: 'Crossfit', certification: null, hireDate: '2025-01-10' }
};
const recepcion = {
  ...entrenador,
  memberId: 12,
  userId: 22,
  firstName: 'Pedro',
  lastName: 'Gómez',
  email: 'pedro@nexfit.test',
  active: false,
  roles: ['staff'],
  trainerProfile: null
};
const administrador = {
  ...entrenador,
  memberId: 13,
  userId: 23,
  firstName: 'Paula',
  lastName: 'Méndez',
  email: 'paula@nexfit.test',
  roles: ['admin'],
  trainerProfile: null
};

const pagina = (content: object[], extra: object = {}) => ({
  content,
  page: 0,
  size: 50,
  totalElements: content.length,
  totalPages: content.length ? 1 : 0,
  ...extra
});
const LISTA = '/api/staff?page=0&size=50';

describe('PersonalComponent', () => {
  let fixture: ComponentFixture<PersonalComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    TestBed.inject(SessionService).establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PersonalComponent);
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

  async function cargar(cuerpo: object[] = [entrenador, recepcion]) {
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina(cuerpo));
    await estabilizar();
  }

  async function abrirNuevo() {
    el().querySelector<HTMLButtonElement>('.nf-cabecera button')!.click();
    await estabilizar();
  }

  async function abrirEditar(indice = 0) {
    el().querySelectorAll<HTMLButtonElement>('button.editar')[indice].click();
    await estabilizar();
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

  function llenarBasicos() {
    escribir('documentNumber', '2020');
    escribir('firstName', 'Ana');
    escribir('lastName', 'Mora');
    escribir('birthDate', '1998-03-04');
    escribir('email', 'ana@nexfit.test');
    // El formulario nuevo no trae ningún rol marcado (G06): se elige Recepción salvo que el caso diga otra cosa.
    marcar('staff', true);
  }

  const pestanas = () => Array.from(el().querySelectorAll<HTMLButtonElement>('.filtros button'));

  it('lista el personal con roles en español, estado y el total en el encabezado', async () => {
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador, recepcion, administrador], { totalElements: 18 }));
    await estabilizar();
    const filas = el().querySelectorAll('tbody tr');
    expect(filas).toHaveLength(3);
    expect(filas[0].textContent).toContain('Laura Ríos');
    expect(filas[0].textContent).toContain('laura@nexfit.test');
    expect(filas[0].textContent).toContain('Entrenador');
    expect(filas[0].textContent).toContain('Activo');
    expect(filas[1].textContent).toContain('Recepción');
    expect(filas[1].textContent).toContain('Inactivo');
    expect(filas[2].textContent).toContain('Administrador');
    expect(el().querySelector('h1')!.textContent).toContain('Personal y roles');
    expect(el().textContent).toContain('Iron Valle · 18 personas en el personal');
  });

  it('la tabla tiene encabezados de columna y una leyenda para lectores de pantalla', async () => {
    await cargar();
    const encabezados = Array.from(el().querySelectorAll('th')).map((t) => t.getAttribute('scope'));
    expect(encabezados).toEqual(['col', 'col', 'col', 'col']);
    expect(el().querySelector('caption')!.textContent).toContain('Personal del gimnasio');
  });

  it('sin personal muestra el aviso', async () => {
    await cargar([]);
    expect(el().textContent).toContain('No hay personal registrado.');
  });

  it('si el listado falla, muestra el error', async () => {
    http.expectOne(LISTA).flush(null, { status: 500, statusText: 'x' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
  });

  it('las pestañas Entrenadores y Recepción filtran en el servidor con el rol', async () => {
    await cargar();
    expect(pestanas().map((b) => b.textContent!.trim())).toEqual(['Todos', 'Entrenadores', 'Recepción', 'Inactivos']);
    pestanas()[1].click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' }).flush(pagina([entrenador]));
    await estabilizar();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(pestanas()[1].getAttribute('aria-pressed')).toBe('true');

    pestanas()[2].click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=staff' }).flush(pagina([recepcion]));
    await estabilizar();
    expect(el().querySelector('tbody')!.textContent).toContain('Pedro Gómez');

    pestanas()[0].click();
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador, recepcion]));
    await estabilizar();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('«Inactivos» filtra en el front sin volver a pedir la lista y no avisa si cabe en una página', async () => {
    await cargar();
    pestanas()[3].click();
    await estabilizar();
    http.expectNone({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' });
    const filas = el().querySelectorAll('tbody tr');
    expect(filas).toHaveLength(1);
    expect(filas[0].textContent).toContain('Pedro Gómez');
    expect(el().querySelector('[role="note"]')).toBeNull();
  });

  it('«Inactivos» avisa que revisa solo la página cargada cuando hay más de una', async () => {
    http.expectOne(LISTA).flush(pagina([entrenador, recepcion], { totalElements: 80, totalPages: 2 }));
    await estabilizar();
    pestanas()[3].click();
    await estabilizar();
    expect(el().querySelector('[role="note"]')!.textContent).toContain('solo las 2 personas de esta página');
  });

  it('«Inactivos» sin nadie inactivo lo dice', async () => {
    await cargar([entrenador]);
    pestanas()[3].click();
    await estabilizar();
    expect(el().textContent).toContain('Nadie está inactivo en esta página.');
  });

  it('crear Recepción: POST con los roles y muestra la contraseña temporal una sola vez', async () => {
    await cargar();
    await abrirNuevo();
    expect(el().querySelector('#titulo-panel')!.textContent).toContain('Nuevo miembro del personal');
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/staff' });
    expect(req.request.body).toMatchObject({
      documentType: 'CC',
      documentNumber: '2020',
      firstName: 'Ana',
      lastName: 'Mora',
      birthDate: '1998-03-04',
      email: 'ana@nexfit.test',
      roles: ['staff']
    });
    expect(req.request.body.specialty).toBeUndefined();
    req.flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-123-abc' }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador]));
    await estabilizar();
    expect(el().querySelector('[role="status"]')?.textContent).toContain('Temp-123-abc');
    expect(el().querySelector('form')).toBeNull();

    el().querySelector<HTMLButtonElement>('[role="status"] button')!.click();
    fixture.detectChanges();
    expect(el().textContent).not.toContain('Temp-123-abc');
  });

  it('G06: sin ningún rol marcado no guarda, avisa «Elige al menos un rol» y no llama al API', async () => {
    await cargar();
    await abrirNuevo();
    expect(el().querySelector<HTMLInputElement>('[name="staff"]')!.checked).toBe(false);
    expect(el().querySelector<HTMLInputElement>('[name="trainer"]')!.checked).toBe(false);
    llenarBasicos();
    marcar('staff', false);
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    await estabilizar();

    http.expectNone({ method: 'POST', url: '/api/staff' });
    expect(el().querySelector('.nf-error-campo')!.textContent).toContain('Elige al menos un rol');
  });

  it('G06: crear un entrenador después de una Recepción no hereda los roles', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/staff' }).flush({ userId: 30, memberId: 40, temporaryPassword: 'Temp-1' }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador]));
    await estabilizar();

    await abrirNuevo();
    expect(el().querySelector<HTMLInputElement>('[name="staff"]')!.checked).toBe(false);
    llenarBasicos();
    marcar('staff', false);
    marcar('trainer', true);
    await estabilizar();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(http.expectOne({ method: 'POST', url: '/api/staff' }).request.body.roles).toEqual(['trainer']);
  });

  it('crear Entrenador: pide y envía los datos de entrenador', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    marcar('staff', false);
    marcar('trainer', true);
    await estabilizar();
    escribir('specialty', 'Yoga');
    escribir('hireDate', '2026-02-01');
    el().querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne({ method: 'POST', url: '/api/staff' });
    expect(req.request.body).toMatchObject({ roles: ['trainer'], specialty: 'Yoga', hireDate: '2026-02-01' });
    expect(req.request.body.certification).toBeUndefined();
    req.flush({ userId: 30, memberId: 40, temporaryPassword: 'x' }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([]));
  });

  it('una persona que ya existía queda afiliada y no hay contraseña', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/staff' }).flush({ userId: 30, memberId: 41, firstName: 'Ana', lastName: 'Mora' });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([]));
    await estabilizar();
    expect(el().querySelector('[role="status"]')?.textContent).toContain('ya existía');
    expect(el().querySelector('code')).toBeNull();
  });

  it('un 400 (menor de edad) se muestra junto al campo', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/staff' }).flush(
      { code: 'VALIDATION_ERROR', field: 'birthDate', message: 'La persona debe ser mayor de 18 años' },
      { status: 400, statusText: 'Bad Request' }
    );
    await estabilizar();
    expect(el().querySelector('form')).not.toBeNull();
    expect(el().querySelector('form [role="alert"]')?.textContent).toContain('mayor de 18');
  });

  it('un 409 con campo se muestra junto a ese campo', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/staff' }).flush(
      { code: 'EMAIL_TAKEN', field: 'email', message: 'Ya hay una cuenta con este correo' },
      { status: 409, statusText: 'Conflict' }
    );
    await estabilizar();
    const campo = el().querySelector('[name="email"]')!.closest('label')!;
    expect(campo.nextElementSibling!.textContent).toContain('Ya hay una cuenta con este correo');
    expect(el().querySelector('form .nf-alerta')).toBeNull();
  });

  it('un 409 sin campo (la persona ya es miembro…) se muestra como alerta del formulario', async () => {
    await cargar();
    await abrirNuevo();
    llenarBasicos();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/staff' }).flush(
      { message: 'La persona ya es miembro de este gimnasio' },
      { status: 409, statusText: 'Conflict' }
    );
    await estabilizar();
    expect(el().querySelector('form .nf-alerta[role="alert"]')?.textContent).toContain('ya es miembro');
  });

  it('editar: abre el panel con los datos, no pide datos personales y hace PATCH con los roles', async () => {
    await cargar();
    await abrirEditar(0);
    const panel = el().querySelector('aside')!;
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.querySelector('#titulo-panel')!.textContent).toContain('Laura Ríos');
    expect(el().querySelector('[name="documentNumber"]')).toBeNull();
    expect(el().querySelector<HTMLInputElement>('[name="specialty"]')!.value).toBe('Crossfit');
    expect(panel.textContent).toContain('Solo uno por gimnasio. Lo asigna el Master.');

    marcar('staff', true);
    fixture.detectChanges();
    el().querySelector('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/staff/11' });
    expect(req.request.body).toMatchObject({ roles: ['staff', 'trainer'], specialty: 'Crossfit', hireDate: '2025-01-10' });
    req.flush(entrenador);
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador]));
    await estabilizar();
    expect(el().querySelector('aside')).toBeNull();
  });

  it('el rol Administrador no se edita: el panel queda en solo lectura, sin Guardar ni Desactivar', async () => {
    await cargar([entrenador, administrador]);
    await abrirEditar(1);
    const panel = el().querySelector('aside')!;
    expect(panel.textContent).toContain('lo asigna el Master');
    expect(panel.querySelector('form')).toBeNull();
    expect(panel.querySelector('button.alternar')).toBeNull();
    expect(panel.querySelector('button.clave')).toBeNull();
    expect(panel.textContent).not.toContain('Guardar');
    expect(panel.textContent).toContain('Administrador');
  });

  it('el panel recibe el foco al abrirse, Escape lo cierra y el foco vuelve al botón Editar', async () => {
    await cargar();
    const boton = el().querySelectorAll<HTMLButtonElement>('button.editar')[0];
    boton.focus();
    boton.click();
    await estabilizar();
    fixture.detectChanges();
    expect(document.activeElement).toBe(el().querySelector('aside'));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await estabilizar();
    expect(el().querySelector('aside')).toBeNull();
    expect(document.activeElement).toBe(boton);
  });

  it('el botón Cerrar tiene nombre accesible y cierra el panel', async () => {
    await cargar();
    await abrirEditar(0);
    const cerrar = el().querySelector<HTMLButtonElement>('button[aria-label="Cerrar el panel"]')!;
    cerrar.click();
    fixture.detectChanges();
    expect(el().querySelector('aside')).toBeNull();
  });

  it('desactivar y activar desde el panel usan POST /deactivate y /activate', async () => {
    await cargar();
    await abrirEditar(0);
    const desactivar = el().querySelector<HTMLButtonElement>('aside button.alternar')!;
    expect(desactivar.textContent).toContain('Desactivar');
    desactivar.click();
    http.expectOne({ method: 'POST', url: '/api/staff/11/deactivate' }).flush({ ...entrenador, active: false });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([{ ...entrenador, active: false }, recepcion]));
    await estabilizar();
    // El panel sigue abierto y ya muestra el estado nuevo.
    expect(el().querySelector('aside button.alternar')!.textContent).toContain('Activar');
    el().querySelector<HTMLButtonElement>('aside button.alternar')!.click();
    http.expectOne({ method: 'POST', url: '/api/staff/11/activate' }).flush({ ...entrenador, active: true });
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador, recepcion]));
  });

  it('si activar o desactivar falla, muestra el mensaje de la API en el panel', async () => {
    await cargar();
    await abrirEditar(0);
    el().querySelector<HTMLButtonElement>('aside button.alternar')!.click();
    http.expectOne({ method: 'POST', url: '/api/staff/11/deactivate' }).flush(
      { message: 'Miembro no encontrado' },
      { status: 404, statusText: 'Not Found' }
    );
    await estabilizar();
    expect(el().querySelector('aside [role="alert"]')?.textContent).toContain('Miembro no encontrado');
  });

  it('«Contraseña temporal» pide confirmar, llama a password-reset y la muestra una sola vez', async () => {
    await cargar();
    await abrirEditar(0);
    el().querySelector<HTMLButtonElement>('aside button.clave')!.click();
    fixture.detectChanges();
    http.expectNone({ method: 'POST', url: '/api/auth/users/21/password-reset' });
    el().querySelector<HTMLButtonElement>('aside button.confirmar-clave')!.click();
    http.expectOne({ method: 'POST', url: '/api/auth/users/21/password-reset' }).flush({ temporaryPassword: 'Nueva-Temp-9' });
    await estabilizar();
    expect(el().querySelector('aside [role="status"]')!.textContent).toContain('Nueva-Temp-9');
    expect(el().querySelector('aside [role="status"]')!.textContent).toContain('Laura Ríos');

    el().querySelector<HTMLButtonElement>('aside [role="status"] button')!.click();
    fixture.detectChanges();
    expect(el().textContent).not.toContain('Nueva-Temp-9');
  });

  it('si el API rechaza la contraseña temporal (403), lo muestra en el panel', async () => {
    await cargar();
    await abrirEditar(0);
    el().querySelector<HTMLButtonElement>('aside button.clave')!.click();
    fixture.detectChanges();
    el().querySelector<HTMLButtonElement>('aside button.confirmar-clave')!.click();
    http.expectOne({ method: 'POST', url: '/api/auth/users/21/password-reset' }).flush(
      { message: 'Solo el Master puede restablecer a quien está en varios gimnasios' },
      { status: 403, statusText: 'Forbidden' }
    );
    await estabilizar();
    expect(el().querySelector('aside [role="alert"]')!.textContent).toContain('Solo el Master');
    expect(el().textContent).not.toContain('Nueva-Temp');
  });

  it('pagina el personal de a 50: muestra el total y pide la página siguiente', async () => {
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador, recepcion], { totalElements: 120, totalPages: 3 }));
    await estabilizar();
    expect(el().textContent).toContain('120 personas · página 1 de 3');
    el().querySelector<HTMLButtonElement>('button.siguiente')!.click();
    http
      .expectOne({ method: 'GET', url: '/api/staff?page=1&size=50' })
      .flush(pagina([recepcion], { page: 1, totalElements: 120, totalPages: 3 }));
    await estabilizar();
    expect(el().textContent).toContain('página 2 de 3');
  });

  it('con una sola página no muestra la paginación', async () => {
    await cargar();
    expect(el().querySelector('app-paginacion')).toBeNull();
  });

  it('si la página actual queda vacía retrocede a la última que existe', async () => {
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador], { totalElements: 51, totalPages: 2 }));
    await estabilizar();
    el().querySelector<HTMLButtonElement>('button.siguiente')!.click();
    http
      .expectOne({ method: 'GET', url: '/api/staff?page=1&size=50' })
      .flush(pagina([], { page: 1, totalElements: 50, totalPages: 1 }));
    http.expectOne({ method: 'GET', url: LISTA }).flush(pagina([entrenador], { totalElements: 50, totalPages: 1 }));
    await estabilizar();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(1);
  });
});
