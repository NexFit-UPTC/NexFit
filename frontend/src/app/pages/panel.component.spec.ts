import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../core/session.service';
import { PanelComponent } from './panel.component';

const gimnasio = {
  date: '2026-11-07',
  timezone: 'America/Bogota',
  activeClients: 612,
  currentMemberships: 538,
  expiringMemberships: 27,
  expiringInDays: 7,
  monthRevenue: 4500000,
  todayCheckIns: 186,
  upcomingOccupancy: { classes: 12, confirmedBookings: 90, capacity: 240, percent: 37.5 }
};
const plataforma = { gyms: 15, branches: 34, clients: 9120, currentMemberships: 6874 };

function ingreso(id: number, nombre: string, instante: string, sede = 'Sede Centro') {
  return {
    id, memberId: id, memberName: nombre, branchId: 1, branchName: sede, checkInAt: instante, checkOutAt: null,
    autoClosed: false, registeredByMemberId: null, registeredByName: null
  };
}

const clase = (id: number, nombre: string, instante: string, reservas: number, cupo: number) => ({
  id, name: nombre, description: null, branchId: 1, branchName: 'Sede Centro', trainerMemberId: 5, trainerName: 'Diego Peña',
  startsAt: instante, durationMinutes: 60, capacity: cupo, status: 'scheduled' as const, confirmedBookings: reservas,
  freeSlots: cupo - reservas
});

const establecimiento = (id: number, nombre: string, activo: boolean) => ({
  id, name: nombre, contactEmail: `${nombre.toLowerCase().replace(/ /g, '')}@correo.co`, timezone: 'America/Bogota',
  active: activo, branchCount: 3, clientCount: 120
});

const equipo = (id: number, nombre: string) => ({
  id, branchId: 1, branchName: 'Sede Centro', name: nombre, category: 'Cardio', status: 'out_of_service' as const,
  acquisitionDate: null, imageUrl: null
});

describe('PanelComponent', () => {
  let fixture: ComponentFixture<PanelComponent>;
  let http: HttpTestingController;

  function montar(roles: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const sesion = TestBed.inject(SessionService);
    sesion.roles.set(roles);
    sesion.establecimiento.set(roles.includes('master') ? null : { organizationId: 1, name: 'Iron Valle' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PanelComponent);
    fixture.detectChanges();
  }
  const el = () => fixture.nativeElement as HTMLElement;
  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const pedir = (url: string, filtro: (p: { get(k: string): string | null }) => boolean = () => true) =>
    http.expectOne((r) => r.url === url && filtro(r.params));
  const pagina = (content: unknown[]) => ({ content, page: 0, size: 50, totalElements: content.length, totalPages: 1 });

  /** Las tres lecturas de «Primeros pasos» (G15), con un gimnasio completo. */
  function completarPrimerosPasos() {
    pedir('/api/branches').flush([{ id: 1, name: 'Sede Centro', active: true }]);
    pedir('/api/membership-plans').flush([{ id: 1, name: 'Mensual', active: true }]);
    pedir('/api/staff').flush({ content: [], page: 0, size: 1, totalElements: 3, totalPages: 1 });
  }

  /** Responde las seis lecturas del panel del gimnasio; cada una se puede cambiar por prueba. */
  async function cargarAdmin(
    datos: Partial<{
      hoy: unknown[]; abiertos: unknown[]; equipos: unknown[]; clases: unknown[]; vencen: unknown[]; entrenadores: unknown[];
      sedes: unknown[]; planes: unknown[]; personal: number;
    }> = {}
  ) {
    montar(['admin']);
    http.expectOne({ method: 'GET', url: '/api/dashboard/gym' }).flush(gimnasio);
    pedir('/api/check-ins', (p) => p.get('open') === null).flush(datos.hoy ?? []);
    pedir('/api/check-ins', (p) => p.get('open') === 'true').flush(datos.abiertos ?? []);
    pedir('/api/equipment').flush(datos.equipos ?? []);
    pedir('/api/classes').flush(pagina(datos.clases ?? []));
    pedir('/api/memberships').flush(datos.vencen ?? []);
    pedir('/api/trainers').flush(datos.entrenadores ?? []);
    // «Primeros pasos» (G15): por defecto el gimnasio está completo (una sede, un plan, tres personas de personal).
    pedir('/api/branches').flush(datos.sedes ?? [{ id: 1, name: 'Sede Centro', active: true }]);
    pedir('/api/membership-plans').flush(datos.planes ?? [{ id: 1, name: 'Mensual', active: true }]);
    pedir('/api/staff').flush({ content: [], page: 0, size: 1, totalElements: datos.personal ?? 3, totalPages: 1 });
    await estabilizar();
  }

  afterEach(() => http.verify());

  it('G15: gimnasio completo (sede, plan y personal) no muestra «Primeros pasos» aunque no haya clases', async () => {
    await cargarAdmin({ clases: [] });
    expect(el().textContent).not.toContain('Primeros pasos');
  });

  it('G15: gimnasio sin sede ni plan muestra la lista de pasos con enlaces y marca lo hecho', async () => {
    await cargarAdmin({ sedes: [], planes: [], personal: 1 });
    const tarjeta = el().querySelector('[aria-labelledby="titulo-pasos"]')!;
    expect(tarjeta.textContent).toContain('Primeros pasos');
    const pasos = Array.from(tarjeta.querySelectorAll('li'));
    expect(pasos).toHaveLength(5);
    expect(pasos[0].textContent).toContain('Pendiente');
    expect(pasos[3].textContent).toContain('Hecho'); // el panel de prueba trae 612 clientes activos
    expect(pasos[0].querySelector('a')!.getAttribute('href')).toBe('/planes');
  });

  it('G15: con sede y plan pero sin más personal que el Administrador sigue apareciendo', async () => {
    await cargarAdmin({ personal: 1 });
    expect(el().textContent).toContain('Primeros pasos');
  });

  it('el Administrador ve las cuatro tarjetas del mockup 18 con la fecha del gimnasio', async () => {
    await cargarAdmin({ abiertos: [ingreso(1, 'Laura Gómez', '2026-11-07T22:42:00Z')] });
    const texto = el().textContent!;
    expect(el().querySelector('h1')!.textContent).toContain('Panel del gimnasio');
    expect(texto).toContain('Sábado 7 de noviembre');
    expect(texto).toContain('Iron Valle');
    expect(el().querySelectorAll('.cifra')).toHaveLength(4);
    expect(texto).toContain('186');
    expect(texto).toContain('612');
    expect(texto).toContain('538 con membresía vigente');
    expect(texto).toContain('Próximos 7 días');
    expect(el().querySelectorAll('.cifra')[1].textContent).toContain('1');
  });

  it('no muestra «Ingresos del mes» ni el monto aunque el API lo devuelva (acuerdo 8)', async () => {
    await cargarAdmin();
    const texto = el().textContent!;
    expect(texto).not.toMatch(/ingresos/i);
    expect(texto).not.toMatch(/4[.,]500[.,]000/);
    expect(texto).not.toContain('$');
  });

  it('pide las entradas de «hoy» con la fecha del gimnasio, no la del navegador, y las clases a 7 días', async () => {
    montar(['admin']);
    http.expectOne('/api/dashboard/gym').flush({ ...gimnasio, date: '2031-02-03' });
    const hoy = pedir('/api/check-ins', (p) => p.get('open') === null);
    expect(hoy.request.params.get('from')).toBe('2031-02-03');
    expect(hoy.request.params.get('to')).toBe('2031-02-03');
    hoy.flush([]);
    pedir('/api/check-ins', (p) => p.get('open') === 'true').flush([]);
    pedir('/api/equipment').flush([]);
    const clases = pedir('/api/classes');
    const desde = new Date(clases.request.params.get('from')!).getTime();
    const hasta = new Date(clases.request.params.get('to')!).getTime();
    expect(hasta - desde).toBe(7 * 86_400_000);
    expect(clases.request.params.get('status')).toBe('scheduled');
    clases.flush(pagina([]));
    const vencen = pedir('/api/memberships');
    expect(vencen.request.params.get('expiringInDays')).toBe('7');
    vencen.flush([]);
    pedir('/api/trainers').flush([]);
    completarPrimerosPasos();
    await estabilizar();
  });

  it('calcula las entradas por hora en la zona del gimnasio y marca el pico', async () => {
    await cargarAdmin({
      hoy: [
        ingreso(1, 'Laura Gómez', '2026-11-07T23:10:00Z'), // 18:10 en Bogotá
        ingreso(2, 'Juan Pérez', '2026-11-07T23:40:00Z'), // 18:40
        ingreso(3, 'Mateo Torres', '2026-11-07T12:05:00Z') // 07:05
      ]
    });
    expect(el().textContent).toContain('Pico 18:00 · 2');
    const horas = Array.from(el().querySelectorAll('.barras li')).map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(horas.find((t) => t.includes('18 horas'))).toContain('2 entradas');
    expect(horas.find((t) => t.includes('7 horas'))).toContain('1 entradas');
    expect(el().querySelectorAll('.barras li.pico')).toHaveLength(1);
  });

  it('lista las entradas recientes con la hora local y la sede', async () => {
    await cargarAdmin({ hoy: [ingreso(1, 'Laura Gómez', '2026-11-07T22:42:00Z', 'Sede Norte')] });
    const recientes = el().querySelector('[aria-labelledby="titulo-recientes"]')!.textContent!;
    expect(recientes).toContain('Laura Gómez');
    expect(recientes).toContain('Sede Norte');
    expect(recientes).toContain('17:42');
  });

  it('avisa que el gráfico es parcial cuando el API llega al tope de 200 entradas', async () => {
    const muchas = Array.from({ length: 200 }, (_, i) => ingreso(i + 1, `Cliente ${i}`, '2026-11-07T23:10:00Z'));
    await cargarAdmin({ hoy: muchas });
    expect(el().textContent).toContain('El gráfico es parcial');
    expect(el().querySelector('.cifra.oscura')!.textContent).toContain('186');
  });

  it('no avisa de gráfico parcial con menos de 200 entradas', async () => {
    await cargarAdmin({ hoy: [ingreso(1, 'Laura Gómez', '2026-11-07T23:10:00Z')] });
    expect(el().textContent).not.toContain('El gráfico es parcial');
  });

  it('«Para revisar» muestra los equipos fuera de servicio y las clases sin cupos', async () => {
    await cargarAdmin({
      equipos: [equipo(1, 'Caminadora #4'), equipo(2, 'Prensa 45°')],
      clases: [clase(1, 'Yoga', '2026-11-07T12:00:00Z', 20, 20), clase(2, 'Spinning', '2026-11-07T23:00:00Z', 18, 20)]
    });
    const revisar = el().querySelector('[aria-labelledby="titulo-revisar"]')!.textContent!;
    expect(revisar).toContain('2 equipos fuera de servicio');
    expect(revisar).toContain('Caminadora #4 y Prensa 45°');
    expect(revisar).toContain('Yoga 07:00 sin cupos');
    expect(revisar).toContain('20 de 20 reservas');
    expect(revisar).not.toContain('Spinning');
  });

  it('«Para revisar» confirma que todo está en orden cuando no hay pendientes', async () => {
    await cargarAdmin({ clases: [clase(2, 'Spinning', '2026-11-07T23:00:00Z', 18, 20)] });
    expect(el().querySelector('[aria-labelledby="titulo-revisar"]')!.textContent).toContain('Todo en orden');
  });

  it('la ocupación muestra el porcentaje y las próximas clases con sus reservas', async () => {
    await cargarAdmin({ clases: [clase(2, 'Spinning', '2026-11-07T23:00:00Z', 18, 20)] });
    const ocupacion = el().querySelector('[aria-labelledby="titulo-ocupacion"]')!.textContent!;
    expect(ocupacion).toContain('38 %');
    expect(ocupacion).toContain('90 de 240 cupos en 12 clases');
    expect(ocupacion).toContain('18:00');
    expect(ocupacion).toContain('Spinning');
    expect(ocupacion).toContain('18/20');
  });

  it('lista las membresías por vencer como información, sin botón de renovar', async () => {
    await cargarAdmin({
      vencen: [
        {
          id: 1, memberId: 9, memberName: 'Mateo Torres', planId: 1, planName: 'Estudiante', startDate: '2026-11-04',
          endDate: '2026-12-03', status: 'active', effectiveStatus: 'current', statusReason: null, statusChangedAt: null,
          createdAt: '2026-11-04T10:00:00Z'
        }
      ]
    });
    const bloque = el().querySelector('[aria-labelledby="titulo-vencer"]')!;
    expect(bloque.textContent).toContain('Mateo Torres');
    expect(bloque.textContent).toContain('Estudiante');
    expect(bloque.textContent).toContain('Vence 3 dic');
    expect(bloque.textContent).toContain('la renovación se hace en recepción');
    expect(bloque.querySelector('button')).toBeNull();
    expect(bloque.textContent).toContain('Se muestran 1 de 27');
  });

  it('«Entrenadores» muestra la especialidad y los alumnos activos de GET /trainers', async () => {
    await cargarAdmin({
      entrenadores: [
        { memberId: 1, name: 'Carlos Ramírez', specialty: 'Fuerza · Hipertrofia', activeStudents: 24 },
        { memberId: 2, name: 'Diego Peña', specialty: null, activeStudents: 1 }
      ]
    });
    const bloque = el().querySelector('[aria-labelledby="titulo-entrenadores"]')!.textContent!;
    expect(bloque).toContain('Carlos Ramírez');
    expect(bloque).toContain('Fuerza · Hipertrofia');
    expect(bloque).toContain('24 clientes');
    expect(bloque).toContain('Sin especialidad');
    expect(bloque).toContain('1 cliente');
  });

  it('si una lectura secundaria falla, avisa con role="alert" y el resto sigue visible', async () => {
    montar(['admin']);
    http.expectOne('/api/dashboard/gym').flush(gimnasio);
    pedir('/api/check-ins', (p) => p.get('open') === null).flush('x', { status: 500, statusText: 'Error' });
    pedir('/api/check-ins', (p) => p.get('open') === 'true').flush([]);
    pedir('/api/equipment').flush([]);
    pedir('/api/classes').flush(pagina([]));
    pedir('/api/memberships').flush([]);
    pedir('/api/trainers').flush([]);
    completarPrimerosPasos();
    await estabilizar();
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('entradas por hora');
    expect(el().querySelectorAll('.cifra')).toHaveLength(4);
  });

  it('muestra un mensaje si no se pueden cargar los indicadores', async () => {
    montar(['admin']);
    http.expectOne('/api/dashboard/gym').flush('x', { status: 500, statusText: 'Error' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('No se pudieron cargar');
  });

  it('el Administrador no pide nada de la plataforma', async () => {
    await cargarAdmin();
    http.expectNone('/api/dashboard/platform');
    http.expectNone('/api/establishments');
    http.expectNone('/api/health-insurance-providers');
    expect(el().textContent).not.toContain('Plataforma NexFit');
  });
});

describe('PanelComponent · Master (mockup 23)', () => {
  let fixture: ComponentFixture<PanelComponent>;
  let http: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;
  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }
  const paginaAuditoria = (content: unknown[]) => ({ content, page: 0, size: 5, totalElements: content.length, totalPages: 1 });

  function montar() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(SessionService).roles.set(['master']);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PanelComponent);
    fixture.detectChanges();
  }

  async function cargarMaster(eventos: unknown[] = []) {
    montar();
    http.expectOne('/api/dashboard/platform').flush(plataforma);
    http.expectOne('/api/establishments').flush([
      establecimiento(1, 'Iron Valle', true),
      establecimiento(2, 'Pulso Fitness', true),
      establecimiento(3, 'Sierra Club', false)
    ]);
    http
      .expectOne((r) => r.url === '/api/health-insurance-providers' && r.params.get('includeInactive') === 'true')
      .flush([
        { id: 1, name: 'Sanitas', active: true },
        { id: 2, name: 'Coomeva', active: false }
      ]);
    const auditoria = http.expectOne((r) => r.url === '/api/audit/events');
    expect(auditoria.request.params.get('size')).toBe('5');
    auditoria.flush(paginaAuditoria(eventos));
    await estabilizar();
  }

  afterEach(() => http.verify());

  it('muestra las cuatro cifras de la plataforma', async () => {
    await cargarMaster();
    expect(el().querySelector('h1')!.textContent).toContain('Plataforma');
    expect(el().querySelectorAll('.cifra')).toHaveLength(4);
    const texto = el().textContent!;
    expect(texto).toContain('Activos en la plataforma');
    expect(texto).toMatch(/9[.,]120/);
    expect(texto).toMatch(/6[.,]874/);
    expect(texto).toContain('El Master no ve datos de clientes ni del personal');
  });

  it('no pide ni muestra nada del panel del gimnasio', async () => {
    await cargarMaster();
    http.expectNone('/api/dashboard/gym');
    http.expectNone('/api/check-ins');
    http.expectNone('/api/trainers');
    http.expectNone('/api/staff');
    expect(el().textContent).not.toContain('Entradas hoy');
    expect(el().textContent).not.toContain('Entrenadores');
  });

  it('la tabla muestra sedes y clientes por gimnasio, sin columna «Administrador»', async () => {
    await cargarMaster();
    const encabezados = Array.from(el().querySelectorAll('th')).map((t) => t.textContent!.trim());
    expect(encabezados).toEqual(['Gimnasio', 'Sedes', 'Clientes', 'Estado', 'Acciones']);
    expect(el().textContent).not.toContain('Sin administrador');
    expect(el().querySelectorAll('tbody tr')).toHaveLength(3);
  });

  it('filtra los gimnasios por estado con su conteo', async () => {
    await cargarMaster();
    const botones = Array.from(el().querySelectorAll<HTMLButtonElement>('.filtros button'));
    expect(botones.map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Todos 3', 'Activos 2', 'Inactivos 1']);
    botones[2].click();
    await estabilizar();
    expect(el().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(el().querySelector('tbody')!.textContent).toContain('Sierra Club');
    expect(botones[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('cada fila ofrece «Asignar administrador» hacia /administrador con el gimnasio elegido', async () => {
    await cargarMaster();
    const enlace = el().querySelector<HTMLAnchorElement>('a[aria-label="Asignar administrador a Pulso Fitness"]')!;
    expect(enlace.getAttribute('href')).toBe('/administrador?org=2');
  });

  it('agrega una EPS al catálogo y la deja ordenada', async () => {
    await cargarMaster();
    const entrada = el().querySelector<HTMLInputElement>('input[name="nuevaEps"]')!;
    entrada.value = 'Compensar';
    entrada.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('.alta')!.dispatchEvent(new Event('submit'));
    const peticion = http.expectOne({ method: 'POST', url: '/api/health-insurance-providers' });
    expect(peticion.request.body).toEqual({ name: 'Compensar' });
    peticion.flush({ id: 3, name: 'Compensar', active: true });
    await estabilizar();
    const nombres = Array.from(el().querySelectorAll('.eps li span:first-child')).map((s) => s.textContent!.trim());
    expect(nombres).toEqual(['Compensar', 'Coomeva', 'Sanitas']);
  });

  it('muestra junto al campo el 409 de una EPS repetida', async () => {
    await cargarMaster();
    const entrada = el().querySelector<HTMLInputElement>('input[name="nuevaEps"]')!;
    entrada.value = 'Sanitas';
    entrada.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('.alta')!.dispatchEvent(new Event('submit'));
    http
      .expectOne({ method: 'POST', url: '/api/health-insurance-providers' })
      .flush(
        { code: 'HEALTH_INSURER_NAME_TAKEN', message: 'Ya existe una EPS con ese nombre' },
        { status: 409, statusText: 'Conflict' }
      );
    await estabilizar();
    expect(el().querySelector('#error-eps')!.textContent).toContain('Ya existe una EPS con ese nombre');
    expect(entrada.getAttribute('aria-invalid')).toBe('true');
  });

  it('la auditoría reciente traduce el evento y muestra el número de usuario, no un nombre', async () => {
    await cargarMaster([
      {
        id: 9, organizationId: 2, actorUserId: 7, eventType: 'ADMIN_ASSIGNED', entityType: 'organization', entityId: 2,
        occurredAt: '2026-11-07T15:40:00Z', ipAddress: null, metadata: {}
      }
    ]);
    const bloque = el().querySelector('[aria-labelledby="titulo-auditoria"]')!.textContent!;
    expect(bloque).toContain('Administrador asignado');
    expect(bloque).toContain('Gimnasio n.º 2 · usuario n.º 7');
  });

  it('en la auditoría reciente no repite al usuario cuando la entidad es quien actúa', async () => {
    await cargarMaster([
      {
        id: 10, organizationId: null, actorUserId: 1, eventType: 'LOGIN', entityType: 'user', entityId: 1,
        occurredAt: '2026-11-07T15:40:00Z', ipAddress: null, metadata: {}
      }
    ]);
    const detalle = el().querySelector('[aria-labelledby="titulo-auditoria"] .evento span')!.textContent!.trim();
    expect(detalle).toBe('usuario n.º 1');
  });

  it('muestra un mensaje si no se pueden cargar las cifras', async () => {
    montar();
    http.expectOne('/api/dashboard/platform').flush('x', { status: 500, statusText: 'Error' });
    http.expectOne('/api/establishments').flush([]);
    http.expectOne((r) => r.url === '/api/health-insurance-providers').flush([]);
    http.expectOne((r) => r.url === '/api/audit/events').flush(paginaAuditoria([]));
    await estabilizar();
    expect(el().querySelector('[role="alert"]')!.textContent).toContain('No se pudieron cargar');
  });

  function buscarCorreo(correo: string) {
    const entrada = el().querySelector<HTMLInputElement>('input[name="correoCuenta"]')!;
    entrada.value = correo;
    entrada.dispatchEvent(new Event('input'));
    el().querySelector<HTMLFormElement>('form.cuenta')!.dispatchEvent(new Event('submit'));
  }

  it('busca una cuenta por correo y muestra la contraseña temporal una sola vez', async () => {
    await cargarMaster();
    buscarCorreo('ana@correo.co');
    const busqueda = http.expectOne((r) => r.url === '/api/auth/users/lookup');
    expect(busqueda.request.params.get('email')).toBe('ana@correo.co');
    busqueda.flush({ id: 7, firstName: 'Ana', lastName: 'Pérez', email: 'ana@correo.co' });
    await estabilizar();
    expect(el().textContent).toContain('Ana Pérez');

    const boton = Array.from(el().querySelectorAll('button')).find((b) => b.textContent!.includes('Generar contraseña temporal'))!;
    boton.click();
    http.expectOne({ method: 'POST', url: '/api/auth/users/7/password-reset' }).flush({ temporaryPassword: 'Temp-123-abc' });
    await estabilizar();
    expect(el().textContent).toContain('Temp-123-abc');
  });

  it('avisa junto a la búsqueda si no hay una cuenta con ese correo', async () => {
    await cargarMaster();
    buscarCorreo('nadie@correo.co');
    http.expectOne((r) => r.url === '/api/auth/users/lookup').flush({ message: 'No hay una cuenta con ese correo' }, { status: 404, statusText: 'Not Found' });
    await estabilizar();
    expect(el().textContent).toContain('No hay una cuenta con ese correo.');
    expect(el().textContent).not.toContain('Generar contraseña temporal');
  });

  it('no busca si el correo está vacío', async () => {
    await cargarMaster();
    buscarCorreo('  ');
    await estabilizar();
    expect(el().textContent).toContain('Escribe el correo de la cuenta.');
  });
});
