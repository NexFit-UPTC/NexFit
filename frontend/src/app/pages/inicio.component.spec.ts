import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessionService } from '../core/session.service';
import { InicioComponent } from './inicio.component';

const progreso = {
  today: '2026-11-07', streak: 12, weeklyGoal: 4, weekCount: 3, weekStart: '2026-11-02', weekEnd: '2026-11-08',
  totalWorkouts: 20
};
const rutina = {
  id: 5, trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis', name: 'Fuerza A',
  category: 'strength', level: 'intermediate', estimatedMinutes: 50, estimatedKcal: 380, createdAt: '2026-10-01T00:00:00Z',
  active: true, exerciseCount: 6
};
const otraRutina = { ...rutina, id: 6, name: 'Cardio suave', category: 'cardio', estimatedMinutes: 30, estimatedKcal: 250, createdAt: '2026-10-20T00:00:00Z', exerciseCount: 3 };
const historial = [
  { id: 1, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-06', completedCount: 1, totalCount: 1 },
  { id: 2, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-05', completedCount: 1, totalCount: 1 },
  { id: 3, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-10-30', completedCount: 1, totalCount: 1 }
];
const entrenoHoy = { id: 4, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-07', completedCount: 5, totalCount: 6 };
const pesos = [
  { id: 1, measuredOn: '2026-10-01', weightKg: 70 },
  { id: 2, measuredOn: '2026-11-01', weightKg: 68.6 }
];
const membresia = (extra: object = {}) => ({
  id: 1, memberId: 20, memberName: 'Luis', planId: 3, planName: 'Mensual', startDate: '2026-10-21', endDate: '2026-11-20',
  status: 'active', effectiveStatus: 'current', statusReason: null, statusChangedAt: null, createdAt: '2026-10-21T00:00:00Z',
  ...extra
});
const sede = (id: number, name: string) => ({ id, name, active: true, city: 'Duitama' });
const ingreso = (id: number, checkInAt: string, checkOutAt: string | null = null) => ({
  id, memberId: 20, memberName: 'Luis', branchId: 1, branchName: 'Centro', checkInAt, checkOutAt, autoClosed: false,
  registeredByMemberId: null, registeredByName: null
});

describe('InicioComponent', () => {
  let fixture: ComponentFixture<InicioComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const hoy = () => el().querySelector('[data-testid="hoy"]') as HTMLElement;
  const botonesDe = (raiz: HTMLElement) => Array.from(raiz.querySelectorAll<HTMLButtonElement>('button'));
  const boton = (texto: string) => botonesDe(el()).find((b) => b.textContent?.trim() === texto)!;
  /** Controles de acción de la tarjeta «Hoy»: botones y enlaces con aspecto de botón. */
  const acciones = () => Array.from(hoy().querySelectorAll<HTMLElement>('.hoy-acciones > *'));
  const principales = () => acciones().filter((a) => a.classList.contains('nf-boton'));
  const estabilizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function montar(
    reservas: object[] = [],
    datos: {
      ingresos?: object[];
      sedes?: object[];
      membresias?: object[] | 'error';
      rutinas?: object[];
      historial?: object[];
    } = {}
  ) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(SessionService).usuario.set({ firstName: 'Laura', lastName: 'Gómez', email: 'l@x.co' });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    http.expectOne('/api/my-progress').flush(progreso);
    http
      .expectOne((r) => r.url === '/api/check-ins' && r.params.get('from') === '2026-11-01' && r.params.get('to') === '2026-11-07')
      .flush(datos.ingresos ?? []);
    http.expectOne('/api/body-weight').flush(pesos);
    http.expectOne('/api/workouts').flush(datos.historial ?? historial);
    http.expectOne((r) => r.url === '/api/bookings' && r.params.get('status') === 'confirmed').flush(reservas);
    const pedidoMembresias = http.expectOne('/api/memberships');
    if (datos.membresias === 'error') pedidoMembresias.flush({}, { status: 500, statusText: 'Error' });
    else pedidoMembresias.flush(datos.membresias ?? [membresia()]);
    http.expectOne('/api/branches').flush(datos.sedes ?? [sede(1, 'Centro')]);
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush(datos.rutinas ?? [rutina]);
    await estabilizar();
  }

  // http.verify() también comprueba que Inicio ya no pide el detalle de la rutina (/api/routines/{id}).
  afterEach(() => http.verify());

  it('saluda por el nombre y muestra racha, meta semanal y peso', async () => {
    await montar();

    expect(el().querySelector('h1')?.textContent).toContain('Hola, Laura');
    expect(el().textContent).toContain('Sábado 7 de noviembre');
    expect(el().textContent).toContain('12 días');
    expect(el().textContent).toContain('3 / 4 entrenamientos');
    expect(el().textContent).toContain('Te falta 1 esta semana');
    expect(el().textContent).toContain('68.6');
    expect(el().textContent).toContain('-1.4 kg desde el primer registro');
  });

  it('marca en la meta semanal los días de la semana con entrenamiento', async () => {
    await montar();

    const hechos = Array.from(el().querySelectorAll('.semana li.hecho')).map((li) => li.getAttribute('aria-label'));
    expect(hechos).toEqual(['J: entrenaste', 'V: entrenaste']);
    expect(el().querySelectorAll('.semana li')).toHaveLength(7);
  });

  describe('tarjeta «Hoy»', () => {
    it('va arriba de todo y, sin entrada, ofrece una sola acción: «Registrar mi entrada»', async () => {
      await montar();

      const primera = el().querySelector('section.nf-tarjeta');
      expect(primera).toBe(hoy());
      expect(hoy().textContent).toContain('Registra tu entrada');
      expect(acciones().map((a) => a.textContent?.trim())).toEqual(['Registrar mi entrada']);
      expect(el().textContent).not.toContain('Empezar');
      expect(el().textContent).not.toContain('Reservar clase');
    });

    it('con varias sedes pide elegirla y envía la elegida; luego muestra «Empezar» como principal y «Registrar salida» como secundaria', async () => {
      await montar([], { sedes: [sede(1, 'Centro'), sede(2, 'Norte')] });

      expect(hoy().querySelectorAll('select[name="sede"] option')).toHaveLength(2);
      boton('Registrar mi entrada').click();
      const post = http.expectOne({ method: 'POST', url: '/api/check-ins' });
      expect(post.request.body).toEqual({ branchId: 1 });
      post.flush(ingreso(9, '2026-11-07T22:42:00Z'));
      await estabilizar();

      expect(hoy().textContent).toContain('Estás en Centro');
      expect(hoy().textContent).toContain('Dentro');
      expect(hoy().textContent).toContain('Entraste a las 17:42');
      expect(principales().map((a) => a.textContent?.trim())).toEqual(['Empezar Fuerza A']);
      expect(principales()[0].getAttribute('href')).toBe('/rutinas/5/entrenar');
      const secundaria = acciones().find((a) => a.classList.contains('nf-boton-sec'))!;
      expect(secundaria.textContent?.trim()).toBe('Registrar salida');

      secundaria.click();
      http.expectOne({ method: 'PATCH', url: '/api/check-ins/9/check-out' }).flush(ingreso(9, '2026-11-07T22:42:00Z', '2026-11-07T23:30:00Z'));
      await estabilizar();
      expect(hoy().textContent).not.toContain('Dentro');
      expect(acciones().map((a) => a.textContent?.trim())).toEqual(['Registrar mi entrada']);
    });

    it('dentro y sin rutina activa, lo dice y deja «Registrar salida» como única acción', async () => {
      await montar([], { ingresos: [ingreso(1, '2026-11-07T15:00:00Z')], rutinas: [] });

      expect(hoy().textContent).toContain('Aún no tienes una rutina activa');
      expect(principales().map((a) => a.textContent?.trim())).toEqual(['Registrar salida']);
    });

    it('si ya entrenó hoy resume los ejercicios y enlaza a «Ver mi progreso», sin pedir otra entrada', async () => {
      await montar([], { historial: [entrenoHoy, ...historial] });

      expect(hoy().querySelector('h2')?.textContent).toContain('Entrenaste hoy: 5 ejercicios');
      expect(principales().map((a) => a.textContent?.trim())).toEqual(['Ver mi progreso']);
      expect(principales()[0].getAttribute('href')).toBe('/progreso');
      expect(hoy().textContent).not.toContain('Registrar mi entrada');
    });

    it('si entrenó hoy y sigue dentro, ofrece además la salida como secundaria', async () => {
      await montar([], { historial: [entrenoHoy], ingresos: [ingreso(1, '2026-11-07T15:00:00Z')] });

      expect(principales().map((a) => a.textContent?.trim())).toEqual(['Ver mi progreso']);
      expect(acciones().map((a) => a.textContent?.trim())).toContain('Registrar salida');
    });

    it('con membresía vencida dice cuándo venció y no ofrece registrar la entrada', async () => {
      await montar([], { membresias: [membresia({ effectiveStatus: 'expired', endDate: '2026-11-01' })] });

      expect(hoy().textContent).toContain('Tu membresía venció el 1 de noviembre');
      expect(hoy().textContent).toContain('Renueva en recepción');
      expect(el().textContent).not.toContain('Registrar mi entrada');
      expect(acciones()).toHaveLength(0);
    });

    it('sin ninguna membresía lo dice y manda a recepción', async () => {
      await montar([], { membresias: [] });

      expect(hoy().textContent).toContain('Aún no tienes membresía');
      expect(hoy().textContent).toContain('Ve a recepción con tu documento');
      expect(el().textContent).not.toContain('Registrar mi entrada');
    });

    it('con membresía suspendida o cancelada no ofrece la entrada y explica qué hacer', async () => {
      await montar([], { membresias: [membresia({ effectiveStatus: 'suspended', status: 'suspended' })] });

      expect(hoy().textContent).toContain('Tu membresía está suspendida');
      expect(hoy().textContent).toContain('Pregunta en recepción');
      expect(el().textContent).not.toContain('Registrar mi entrada');
    });

    it('si no se pudo consultar la membresía no bloquea la entrada: la valida el servidor', async () => {
      await montar([], { membresias: 'error' });

      expect(boton('Registrar mi entrada')).toBeDefined();
    });

    it('muestra el error del servidor al registrar la entrada', async () => {
      await montar();

      boton('Registrar mi entrada').click();
      http.expectOne({ method: 'POST', url: '/api/check-ins' }).flush({ message: 'No tienes una membresía vigente.' }, { status: 409, statusText: 'Conflict' });
      await estabilizar();

      expect(hoy().querySelector('[role="alert"]')?.textContent).toContain('No tienes una membresía vigente.');
    });
  });

  describe('rutinas', () => {
    const dentro = { ingresos: [ingreso(1, '2026-11-07T15:00:00Z')] };

    it('muestra nombre, minutos, kcal y número de ejercicios, sin repetir la lista de ejercicios', async () => {
      await montar([], dentro);

      expect(hoy().textContent).toContain('≈ 50 min');
      expect(hoy().textContent).toContain('≈ 380 kcal');
      expect(hoy().textContent).toContain('6 ejercicios');
      expect(hoy().textContent).toContain('Fuerza · Intermedio');
      expect(hoy().textContent).toContain('De Ana Ruiz, tu entrenador');
      expect(el().textContent).not.toContain('Ejercicios de tu rutina');
      expect(el().textContent).not.toContain('Press banca');
      expect(el().textContent).not.toContain('descanso 60 s');
    });

    it('con varias rutinas activas deja elegir cuál empezar; por defecto la más reciente', async () => {
      await montar([], { ...dentro, rutinas: [rutina, otraRutina] });

      const selector = hoy().querySelector<HTMLSelectElement>('select[name="rutina"]')!;
      expect(Array.from(selector.options).map((o) => o.textContent?.trim())).toEqual(['Cardio suave', 'Fuerza A']);
      // El selector muestra la rutina que se va a empezar (no queda en blanco).
      expect(selector.selectedOptions[0]?.textContent?.trim()).toBe('Cardio suave');
      expect(principales()[0].textContent?.trim()).toBe('Empezar Cardio suave');
      expect(principales()[0].getAttribute('href')).toBe('/rutinas/6/entrenar');

      selector.value = selector.options[1].value;
      selector.dispatchEvent(new Event('change'));
      await estabilizar();
      expect(principales()[0].textContent?.trim()).toBe('Empezar Fuerza A');
      expect(principales()[0].getAttribute('href')).toBe('/rutinas/5/entrenar');
    });

    it('con una sola rutina no muestra selector', async () => {
      await montar([], dentro);

      expect(hoy().querySelector('select[name="rutina"]')).toBeNull();
    });

    it('lista todas las rutinas activas en su tarjeta', async () => {
      await montar([], { rutinas: [rutina, otraRutina] });

      expect(el().textContent).toContain('Tus rutinas activas');
      expect(el().textContent).toContain('Cardio suave');
      expect(el().textContent?.replace(/\s+/g, ' ')).toContain('3 ejercicios · ≈ 30 min · ≈ 250 kcal');
    });

    it('invita a esperar la rutina cuando no hay una activa', async () => {
      await montar([], { rutinas: [] });

      expect(el().textContent).toContain('Aún no tienes una rutina activa');
    });
  });

  describe('membresía', () => {
    const insignia = () => el().querySelector('[data-testid="insignia-membresia"]')!;

    it('vigente con más de 7 días: «Activa» y los días que le quedan', async () => {
      await montar();

      expect(insignia().textContent?.trim()).toBe('Activa');
      expect(el().textContent).toContain('Mensual');
      expect(el().textContent).toContain('13 días');
      expect(el().textContent).toContain('Vence el 20 de noviembre');
    });

    it('con 7 días o menos se marca «Por vencer», no «Activa»', async () => {
      await montar([], { membresias: [membresia({ endDate: '2026-11-14' })] });

      expect(insignia().textContent?.trim()).toBe('Por vencer');
      expect(insignia().classList.contains('aviso')).toBe(true);
      expect(el().textContent).toContain('Está por vencer: vence el 14 de noviembre');
      expect(el().textContent).not.toContain('Activa');
    });

    it('con 8 días todavía es «Activa»', async () => {
      await montar([], { membresias: [membresia({ endDate: '2026-11-15' })] });

      expect(insignia().textContent?.trim()).toBe('Activa');
    });

    it('vencida se marca «Vencida» con su fecha', async () => {
      await montar([], { membresias: [membresia({ effectiveStatus: 'expired', endDate: '2026-11-01' })] });

      expect(insignia().textContent?.trim()).toBe('Vencida');
      expect(insignia().classList.contains('alerta')).toBe(true);
    });

    it('sin membresía lo dice', async () => {
      await montar([], { membresias: [] });

      expect(el().querySelector('#t-plan')?.parentElement?.textContent).toContain('Aún no tienes membresía');
    });
  });

  describe('explicaciones', () => {
    it('la racha dice que son días seguidos con entrenamiento guardado', async () => {
      await montar();

      expect(el().querySelector('#t-racha')?.parentElement?.textContent).toContain('Días seguidos en los que guardaste un entrenamiento');
    });

    it('el calendario dice que cada día marcado es una entrada y no la racha', async () => {
      await montar();

      expect(el().querySelector('#t-mes')?.closest('section')?.textContent).toContain('día en que registraste tu entrada');
    });

    it('marca en la asistencia del mes solo los días con entrada registrada', async () => {
      await montar([], {
        ingresos: [ingreso(1, '2026-11-05T15:00:00Z', '2026-11-05T16:00:00Z'), ingreso(2, '2026-11-03T15:00:00Z', '2026-11-03T16:00:00Z')]
      });

      const hechos = el().querySelectorAll('.nf-calendario li.hecho');
      expect(hechos).toHaveLength(2);
      expect(hechos[0].getAttribute('aria-label')).toBe('3 de noviembre: con entrada registrada');
      expect(el().textContent).toContain('2 días con entrada registrada');
    });
  });

  it('solo lista clases futuras confirmadas y máximo tres', async () => {
    const futuro = (dia: number) => `2099-01-0${dia}T13:00:00Z`;
    await montar([
      { id: 1, classId: 1, className: 'Spinning', classStartsAt: '2000-01-01T13:00:00Z', branchName: 'Centro' },
      { id: 2, classId: 2, className: 'Yoga', classStartsAt: futuro(3), branchName: 'Centro' },
      { id: 3, classId: 3, className: 'Zumba', classStartsAt: futuro(1), branchName: 'Norte' },
      { id: 4, classId: 4, className: 'Pilates', classStartsAt: futuro(2), branchName: 'Centro' },
      { id: 5, classId: 5, className: 'Boxeo', classStartsAt: futuro(4), branchName: 'Centro' }
    ]);

    const nombres = Array.from(el().querySelectorAll('.nf-proximas strong'))
      .map((e) => e.textContent)
      .filter((n) => ['Zumba', 'Pilates', 'Yoga', 'Boxeo', 'Spinning'].includes(n ?? ''));
    expect(nombres).toEqual(['Zumba', 'Pilates', 'Yoga']);
  });

  it('avisa si no se pudo cargar el progreso y permite reintentar', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    http.expectOne('/api/my-progress').flush({}, { status: 500, statusText: 'Error' });
    http.match(() => true).forEach((r) => r.flush([]));
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No pudimos cargar tu información');
    boton('Reintentar').click();
    http.expectOne('/api/my-progress').flush(progreso);
    http.match(() => true).forEach((r) => r.flush([]));
  });
});
