import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionService } from '../core/session.service';
import { ClasesComponent } from './clases.component';

const clase = {
  id: 1,
  name: 'Spinning',
  description: null,
  branchId: 2,
  branchName: 'Sede Norte',
  trainerMemberId: 9,
  trainerName: 'Carlos Rojas',
  startsAt: '2026-11-10T23:00:00Z', // martes 10, 18:00 en Bogotá
  durationMinutes: 45,
  capacity: 10,
  status: 'scheduled',
  confirmedBookings: 4,
  freeSlots: 6
};
const llena = { ...clase, id: 2, name: 'Yoga', trainerName: 'Valentina Suárez', confirmedBookings: 10, freeSlots: 0 };
const cancelada = { ...clase, id: 3, name: 'Fuerza guiada', status: 'cancelled', startsAt: '2026-11-11T17:00:00Z', confirmedBookings: 0, freeSlots: 10 };
const pagina = (content: object[], extra: object = {}) => ({
  content,
  page: 0,
  size: 12,
  totalElements: content.length,
  totalPages: 1,
  ...extra
});
const sede = { id: 2, name: 'Sede Norte', active: true };
const gimnasio = { date: '2026-11-10', timezone: 'America/Bogota' };
const entrenadores = {
  content: [
    { memberId: 9, firstName: 'Carlos', lastName: 'Rojas', active: true, roles: ['trainer'] },
    { memberId: 10, firstName: 'Inés', lastName: 'Mora', active: false, roles: ['trainer'] }
  ],
  page: 0,
  size: 50,
  totalElements: 2,
  totalPages: 1
};

describe('ClasesComponent', () => {
  let fixture: ComponentFixture<ClasesComponent>;
  let http: HttpTestingController;

  function configurar(roles: string[]) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const sesion = TestBed.inject(SessionService);
    sesion.roles.set(roles);
    sesion.establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClasesComponent);
    fixture.detectChanges();
  }

  async function montar(roles: string[], clases: object[] = [clase, llena]) {
    configurar(roles);
    http.expectOne({ method: 'GET', url: '/api/branches' }).flush([sede]);
    if (roles.includes('trainer')) {
      // El Entrenador primero averigua su memberId (GET /trainers solo lo devuelve a él) y filtra por él.
      http.expectOne('/api/trainers').flush([{ memberId: 9, name: 'Carlos Rojas', specialty: null, activeStudents: 3 }]);
    }
    const pedida = http.expectOne((r) => r.url === '/api/classes');
    if (roles.includes('trainer')) expect(pedida.request.params.get('trainerMemberId')).toBe('9');
    pedida.flush(pagina(clases));
    await estabilizar();
  }

  /** El Administrador abre en la vista de semana: pide la zona del gimnasio y luego programadas y canceladas. */
  async function montarAdmin(programadas: object[] = [clase, llena], canceladas: object[] = []) {
    configurar(['admin']);
    http.expectOne({ method: 'GET', url: '/api/branches' }).flush([sede]);
    http.expectOne('/api/dashboard/gym').flush(gimnasio);
    await responderSemana(programadas, canceladas);
  }

  async function responderSemana(programadas: object[], canceladas: object[] = []) {
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'scheduled').flush(pagina(programadas));
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'cancelled').flush(pagina(canceladas));
    await estabilizar();
  }

  afterEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.replace(/[‹›]/g, '').trim() === texto);

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function poner(nombre: string, valor: string) {
    const c = el().querySelector<HTMLInputElement>(`[name="${nombre}"]`)!;
    c.value = valor;
    c.dispatchEvent(new Event('input'));
  }

  async function abrirProgramar() {
    boton('Programar clase')!.click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' }).flush(entrenadores);
    await estabilizar();
  }

  // ---- Cliente, Staff y Entrenador: la lista de siempre ----------------------------------------

  it('lista las clases con sede, entrenador y cupos ocupados', async () => {
    await montar(['client']);
    const filas = el().querySelectorAll('tbody tr');
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('Spinning');
    expect(filas[0].textContent).toContain('Sede Norte');
    expect(filas[0].textContent).toContain('Carlos Rojas');
    expect(filas[0].textContent).toContain('4/10');
  });

  it('pide solo las clases desde hoy', async () => {
    configurar(['client']);
    http.expectOne({ method: 'GET', url: '/api/branches' }).flush([]);
    const req = http.expectOne((r) => r.url === '/api/classes');
    expect(req.request.params.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(req.request.params.get('page')).toBe('0');
    req.flush(pagina([]));
    await estabilizar();
    expect(el().textContent).toContain('No hay clases');
  });

  it('el Cliente reserva para sí; una clase llena muestra «Sin cupos» deshabilitado', async () => {
    await montar(['client']);
    expect(boton('Sin cupos')!.disabled).toBe(true);
    expect(boton('Programar clase')).toBeUndefined();
    boton('Reservar')!.click();
    const req = http.expectOne({ method: 'POST', url: '/api/bookings' });
    expect(req.request.body).toEqual({ classId: 1 });
    req.flush({ id: 5 }, { status: 201, statusText: 'Created' });
    http.expectOne((r) => r.url === '/api/classes').flush(pagina([clase, llena]));
    await estabilizar();
    expect(el().textContent).toContain('Reservaste «Spinning»');
  });

  it('muestra el motivo si el servidor rechaza la reserva', async () => {
    await montar(['client']);
    boton('Reservar')!.click();
    http
      .expectOne({ method: 'POST', url: '/api/bookings' })
      .flush({ code: 'NO_VALID_MEMBERSHIP', field: 'status', message: 'El cliente no tiene una membresía vigente el día de la clase' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(el().textContent).toContain('no tiene una membresía vigente');
  });

  it('el Staff reserva a nombre de un cliente', async () => {
    await montar(['staff']);
    boton('Reservar a un cliente')!.click();
    http
      .expectOne((r) => r.url === '/api/clients')
      .flush({ content: [{ memberId: 7, firstName: 'Ana', lastName: 'Pérez', documentNumber: '123' }], page: 0, size: 20, totalElements: 1, totalPages: 1 });
    await estabilizar();
    const select = el().querySelector<HTMLSelectElement>('select[name="clienteReserva"]')!;
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/bookings' });
    expect(req.request.body).toEqual({ classId: 1, memberId: 7 });
    req.flush({ id: 6, memberName: 'Ana Pérez' }, { status: 201, statusText: 'Created' });
    http.expectOne((r) => r.url === '/api/classes').flush(pagina([clase]));
    await estabilizar();
    expect(el().textContent).toContain('Reserva confirmada para Ana Pérez');
  });

  it.each([['client'], ['staff'], ['trainer']])(
    'el rol %s no ve la semana, ni el interruptor de vista, ni controles del Administrador',
    async (rol) => {
      await montar([rol]);
      http.expectNone('/api/dashboard/gym');
      expect(el().querySelector('table.semana')).toBeNull();
      expect(el().querySelector('.vistas')).toBeNull();
      expect(boton('Semana')).toBeUndefined();
      expect(boton('Programar clase')).toBeUndefined();
      expect(boton('Editar')).toBeUndefined();
      expect(boton('Cancelar clase')).toBeUndefined();
      expect(el().querySelector('h1')!.textContent).toBe(rol === 'trainer' ? 'Mis clases' : 'Clases');
      expect(el().querySelectorAll('tbody tr')).toHaveLength(2);
    }
  );

  it('para el Entrenador la lista muestra la fecha y las filas, sin filtro de estado', async () => {
    await montar(['trainer']);
    expect(el().querySelector('select[name="filtroEstado"]')).toBeNull();
    expect(el().querySelector('select[name="filtroSede"]')).not.toBeNull();
  });

  // ---- Administrador: vista de semana (mockup 20) ---------------------------------------------

  it('el Administrador abre en la semana y la pide con la zona del gimnasio, programadas y canceladas', async () => {
    configurar(['admin']);
    http.expectOne('/api/branches').flush([sede]);
    http.expectOne('/api/dashboard/gym').flush({ date: '2026-11-10', timezone: 'America/Bogota' });
    const programadas = http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'scheduled');
    const canceladas = http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'cancelled');
    // Lunes 9 a las 00:00 de Bogotá (UTC-5) hasta el lunes 16.
    expect(programadas.request.params.get('from')).toBe('2026-11-09T05:00:00.000Z');
    expect(programadas.request.params.get('to')).toBe('2026-11-16T05:00:00.000Z');
    expect(programadas.request.params.get('size')).toBe('50');
    programadas.flush(pagina([]));
    canceladas.flush(pagina([]));
    await estabilizar();
    expect(el().querySelector('h1')!.textContent).toContain('Clases y horarios');
    expect(el().textContent).toContain('Iron Valle');
  });

  it('dibuja la semana: días en columnas, horas en filas, entrenador, cupos, «Llena» y «Cancelada»', async () => {
    await montarAdmin([clase, llena], [cancelada]);
    expect(el().textContent).toContain('Semana del 9 al 15 de noviembre'); // NEX-159: el rótulo incluye siempre el domingo
    const columnas = Array.from(el().querySelectorAll('thead th')).map((t) => t.textContent!.trim());
    expect(columnas).toEqual(['Hora', 'Lun 9', 'Mar 10', 'Mié 11', 'Jue 12', 'Vie 13', 'Sáb 14']);
    expect(el().querySelector('th[aria-current="date"]')!.textContent).toContain('Mar 10');
    const horas = Array.from(el().querySelectorAll('tbody th[scope="row"]')).map((t) => t.textContent!.trim());
    expect(horas).toEqual(['12:00', '18:00']);
    const texto = el().querySelector('tbody')!.textContent!;
    expect(texto).toContain('Spinning');
    expect(texto).toContain('Carlos R.');
    expect(texto).toContain('4/10');
    expect(texto).toContain('Yoga');
    expect(texto).toContain('Valentina S.');
    expect(texto).toContain('10/10');
    expect(el().querySelectorAll('tbody .clase .nf-insignia.aviso')).toHaveLength(1);
    expect(el().querySelector('.clase.cancelada')!.textContent).toContain('Cancelada');
    expect(el().querySelector('.clase.cancelada')!.tagName).toBe('DIV');
  });

  it('cada clase de la semana es un botón con nombre accesible', async () => {
    await montarAdmin([clase]);
    const chip = el().querySelector<HTMLButtonElement>('button.clase')!;
    expect(chip.getAttribute('aria-label')).toBe('Spinning, Mar 10 a las 18:00, 4 de 10 cupos. Abrir para editar');
  });

  it('no inventa lo que el API no tiene: sin sala, sin categorías y sin «avisa a los inscritos»', async () => {
    await montarAdmin([clase, llena], [cancelada]);
    await abrirProgramar();
    const texto = el().textContent!;
    expect(texto).not.toMatch(/sala/i);
    expect(texto).not.toContain('Cardio y funcional');
    expect(texto).not.toContain('Bienestar');
    expect(texto).not.toContain('avisa a los inscritos');
    expect(texto).toContain('Sin repetición: cada clase se programa por fecha');
  });

  it('muestra el domingo solo si hay una clase ese día', async () => {
    await montarAdmin([{ ...clase, startsAt: '2026-11-15T17:00:00Z' }]);
    const columnas = Array.from(el().querySelectorAll('thead th')).map((t) => t.textContent!.trim());
    expect(columnas.at(-1)).toBe('Dom 15');
    expect(el().textContent).toContain('Semana del 9 al 15 de noviembre');
  });

  it('semana sin clases: invita a programar', async () => {
    await montarAdmin([], []);
    expect(el().querySelector('table.semana')).toBeNull();
    expect(el().querySelector('.nf-vacio')!.textContent).toContain('No hay clases esta semana');
  });

  it('H08: si la primera semana está vacía, salta a la primera semana que tenga clases', async () => {
    await montarAdmin([], []);
    // La primera clase programada cae el martes 24 de noviembre (la semana del lunes 23).
    const futura = { ...clase, startsAt: '2026-11-24T23:00:00Z' };
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('size') === '1').flush(pagina([futura]));
    await responderSemana([futura]);
    expect(el().querySelector('h2')!.textContent).toContain('23');
    expect(el().querySelector('table.semana')).not.toBeNull();
  });

  it('G07: al programar una clase de otra semana, la vista salta a esa semana y avisa', async () => {
    await montarAdmin();
    await abrirProgramar();
    poner('name', 'Funcional');
    poner('fecha', '2026-11-24');
    poner('hora', '18:00');
    const sedeSel = el().querySelector<HTMLSelectElement>('select[name="branchId"]')!;
    sedeSel.selectedIndex = 1;
    sedeSel.dispatchEvent(new Event('change'));
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/classes' }).flush(clase, { status: 201, statusText: 'Created' });
    const nueva = { ...clase, name: 'Funcional', startsAt: '2026-11-24T23:00:00Z' };
    const semana = http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'scheduled');
    expect(new Date(semana.request.params.get('from')!).toISOString()).toBe('2026-11-23T05:00:00.000Z');
    semana.flush(pagina([nueva]));
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('status') === 'cancelled').flush(pagina([]));
    await estabilizar();
    expect(el().textContent).toContain('Clase «Funcional» programada.');
    expect(el().querySelector('table.semana')!.textContent).toContain('Funcional');
  });

  it('si la semana falla, avisa con role="alert"', async () => {
    configurar(['admin']);
    http.expectOne('/api/branches').flush([]);
    http.expectOne('/api/dashboard/gym').flush(gimnasio);
    http.expectOne((r) => r.params.get('status') === 'scheduled').flush('x', { status: 500, statusText: 'Error' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('No se pudo cargar la semana');
  });

  it('si no se puede leer la zona del gimnasio usa la de Bogotá y sigue cargando la semana', async () => {
    configurar(['admin']);
    http.expectOne('/api/branches').flush([]);
    http.expectOne('/api/dashboard/gym').flush('x', { status: 500, statusText: 'Error' });
    await responderSemana([clase]);
    expect(el().querySelector('table.semana')).not.toBeNull();
  });

  it('recorre todas las páginas de la semana (el API entrega de a 50)', async () => {
    configurar(['admin']);
    http.expectOne('/api/branches').flush([]);
    http.expectOne('/api/dashboard/gym').flush(gimnasio);
    http
      .expectOne((r) => r.params.get('status') === 'scheduled' && r.params.get('page') === '0')
      .flush(pagina([clase], { totalPages: 2, totalElements: 51 }));
    http.expectOne((r) => r.params.get('status') === 'cancelled').flush(pagina([]));
    http
      .expectOne((r) => r.params.get('status') === 'scheduled' && r.params.get('page') === '1')
      .flush(pagina([llena], { page: 1, totalPages: 2, totalElements: 51 }));
    await estabilizar();
    expect(el().querySelectorAll('button.clase')).toHaveLength(2);
  });

  it('«Semana siguiente» y «Esta semana» (con texto visible) mueven la semana y vuelven a pedirla', async () => {
    await montarAdmin();
    boton('Semana siguiente')!.click();
    const siguiente = http.expectOne((r) => r.params.get('status') === 'scheduled');
    expect(siguiente.request.params.get('from')).toBe('2026-11-16T05:00:00.000Z');
    siguiente.flush(pagina([]));
    http.expectOne((r) => r.params.get('status') === 'cancelled').flush(pagina([]));
    await estabilizar();
    boton('Esta semana')!.click();
    // NEX-159: «Semana anterior» también tiene texto, no solo el símbolo.
    expect(boton('Semana anterior')).toBeTruthy();
    expect(http.expectOne((r) => r.params.get('status') === 'scheduled').request.params.get('from')).toBe(
      '2026-11-09T05:00:00.000Z'
    );
    http.expectOne((r) => r.params.get('status') === 'cancelled').flush(pagina([]));
  });

  it('el filtro de sede se manda al pedir la semana', async () => {
    await montarAdmin();
    const select = el().querySelector<HTMLSelectElement>('select[name="filtroSede"]')!;
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    const req = http.expectOne((r) => r.params.get('status') === 'scheduled');
    expect(req.request.params.get('branchId')).toBe('2');
    req.flush(pagina([]));
    http.expectOne((r) => r.params.get('status') === 'cancelled').flush(pagina([]));
  });

  it('«Lista» muestra la tabla de siempre con Editar y Cancelar clase', async () => {
    await montarAdmin();
    boton('Lista')!.click();
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('size') === '12').flush(pagina([clase, llena]));
    await estabilizar();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(2);
    expect(boton('Editar')).toBeDefined();
    expect(boton('Cancelar clase')).toBeDefined();
    expect(boton('Lista')!.getAttribute('aria-pressed')).toBe('true');
  });

  // ---- Administrador: programar, editar y cancelar ---------------------------------------------

  it('programar: Fecha y Hora se convierten a un instante ISO en la zona del gimnasio', async () => {
    await montarAdmin();
    await abrirProgramar();
    expect(el().querySelectorAll('select[name="trainerMemberId"] option')).toHaveLength(2);
    poner('name', 'Funcional');
    poner('fecha', '2026-11-12');
    poner('hora', '18:00');
    const sedeSel = el().querySelector<HTMLSelectElement>('select[name="branchId"]')!;
    sedeSel.selectedIndex = 1;
    sedeSel.dispatchEvent(new Event('change'));
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'POST', url: '/api/classes' });
    expect(req.request.body).toMatchObject({ name: 'Funcional', branchId: 2, durationMinutes: 60, capacity: 20 });
    expect(req.request.body.startsAt).toBe('2026-11-12T23:00:00.000Z');
    req.flush(clase, { status: 201, statusText: 'Created' });
    await responderSemana([clase]);
    expect(el().querySelector('aside')).toBeNull();
  });

  it('programar sin fecha, hora o sede avisa junto al campo y no llama al API', async () => {
    await montarAdmin();
    await abrirProgramar();
    poner('name', 'Funcional');
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    await estabilizar();
    http.expectNone({ method: 'POST', url: '/api/classes' });
    expect(el().querySelector('aside')!.textContent).toContain('Selecciona una sede');
    expect(el().querySelector('aside')!.textContent).toContain('La fecha y la hora de inicio son obligatorias');
  });

  async function enviarConError(cuerpo: object, estado = 409) {
    await montarAdmin();
    await abrirProgramar();
    poner('name', 'Funcional');
    poner('fecha', '2026-11-12');
    poner('hora', '18:00');
    const sedeSel = el().querySelector<HTMLSelectElement>('select[name="branchId"]')!;
    sedeSel.selectedIndex = 1;
    sedeSel.dispatchEvent(new Event('change'));
    await estabilizar();
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'POST', url: '/api/classes' }).flush(cuerpo, { status: estado, statusText: 'Error' });
    await estabilizar();
  }
  const siguienteDe = (nombre: string) =>
    el().querySelector(`[name="${nombre}"]`)!.closest('label')!.nextElementSibling as HTMLElement;

  it('TRAINER_OVERLAP (409) sale junto al campo Entrenador', async () => {
    await enviarConError({ code: 'TRAINER_OVERLAP', field: 'trainerMemberId', message: 'El entrenador ya tiene una clase a esa hora' });
    expect(siguienteDe('trainerMemberId').textContent).toContain('ya tiene una clase a esa hora');
    expect(el().querySelector('aside .nf-alerta')).toBeNull();
  });

  it('CAPACITY_BELOW_BOOKINGS (409) sale junto al cupo máximo', async () => {
    await enviarConError({ code: 'CAPACITY_BELOW_BOOKINGS', field: 'capacity', message: 'El cupo no puede bajar de las reservas' });
    expect(el().querySelector('aside')!.textContent).toContain('El cupo no puede bajar de las reservas');
    expect(el().querySelector('aside .nf-alerta')).toBeNull();
  });

  it('CLASS_HAS_BOOKINGS (409) sale junto a la fecha y hora', async () => {
    await enviarConError({ code: 'CLASS_HAS_BOOKINGS', field: 'startsAt', message: 'Tiene reservas: no se puede cambiar la hora' });
    expect(el().querySelector('aside .nf-error-campo')!.textContent).toContain('no se puede cambiar la hora');
  });

  it('un 409 sin campo se muestra como alerta del formulario', async () => {
    await enviarConError({ code: 'CLASS_CANCELLED', message: 'La clase está cancelada' });
    expect(el().querySelector('aside .nf-alerta[role="alert"]')!.textContent).toContain('La clase está cancelada');
  });

  it('editar desde la semana precarga la fecha y la hora del gimnasio y hace PUT', async () => {
    await montarAdmin();
    el().querySelector<HTMLButtonElement>('button.clase')!.click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' }).flush(entrenadores);
    await estabilizar();
    expect(el().querySelector('#titulo-panel')!.textContent).toContain('Editar clase');
    expect(el().querySelector<HTMLInputElement>('[name="fecha"]')!.value).toBe('2026-11-10');
    expect(el().querySelector<HTMLInputElement>('[name="hora"]')!.value).toBe('18:00');
    poner('capacity', '12');
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PUT', url: '/api/classes/1' });
    expect(req.request.body.startsAt).toBe('2026-11-10T23:00:00.000Z');
    expect(req.request.body.capacity).toBe(12);
    req.flush(clase);
    await responderSemana([clase]);
  });

  it('cancelar una clase explica que cancela las reservas y no promete avisos', async () => {
    await montarAdmin();
    el().querySelector<HTMLButtonElement>('button.clase')!.click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' }).flush(entrenadores);
    await estabilizar();
    boton('Cancelar esta clase')!.click();
    await estabilizar();
    expect(el().textContent).toContain('Se cancelan también las 4 reservas confirmadas');
    expect(el().textContent).not.toContain('avisa a los inscritos');
    const motivo = el().querySelector<HTMLTextAreaElement>('textarea[name="motivoClase"]')!;
    motivo.value = 'Entrenador enfermo';
    motivo.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne({ method: 'PATCH', url: '/api/classes/1/cancel' });
    expect(req.request.body).toEqual({ reason: 'Entrenador enfermo' });
    req.flush({ ...clase, status: 'cancelled' });
    await responderSemana([], [{ ...clase, status: 'cancelled', confirmedBookings: 0 }]);
    expect(el().textContent).toContain('Clase «Spinning» cancelada');
    expect(el().querySelector('.clase.cancelada')!.textContent).toContain('Cancelada');
  });

  it('cancelar desde la lista sigue funcionando', async () => {
    await montarAdmin();
    boton('Lista')!.click();
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('size') === '12').flush(pagina([clase, llena]));
    await estabilizar();
    el().querySelectorAll<HTMLButtonElement>('tbody tr')[0].querySelectorAll('button')[1].click();
    await estabilizar();
    expect(el().textContent).toContain('Se cancelan también las 4 reservas confirmadas');
    el().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    http.expectOne({ method: 'PATCH', url: '/api/classes/1/cancel' }).flush({ ...clase, status: 'cancelled' });
    http.expectOne((r) => r.url === '/api/classes' && r.params.get('size') === '12').flush(pagina([]));
    await estabilizar();
    expect(el().textContent).toContain('Clase «Spinning» cancelada');
  });

  it('el panel recibe el foco, Escape lo cierra y el foco vuelve al botón que lo abrió', async () => {
    await montarAdmin();
    const abrir = boton('Programar clase')!;
    abrir.focus();
    abrir.click();
    http.expectOne({ method: 'GET', url: '/api/staff?page=0&size=50&role=trainer' }).flush(entrenadores);
    await estabilizar();
    fixture.detectChanges();
    const panel = el().querySelector('aside')!;
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-labelledby')).toBe('titulo-panel');
    expect(document.activeElement).toBe(panel);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await estabilizar();
    expect(el().querySelector('aside')).toBeNull();
    expect(document.activeElement).toBe(abrir);
  });
});
