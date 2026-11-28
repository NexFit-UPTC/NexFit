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
  active: true, exerciseCount: 1
};
const detalle = {
  ...rutina,
  exercises: [
    { id: 51, exerciseId: 100, exerciseName: 'Press banca', muscleGroup: 'Pecho', imageUrl: null, order: 1, series: 3,
      repetitions: 12, restSeconds: 60 }
  ]
};
const historial = [
  { id: 1, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-06', completedCount: 1, totalCount: 1 },
  { id: 2, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-05', completedCount: 1, totalCount: 1 },
  { id: 3, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-10-30', completedCount: 1, totalCount: 1 }
];
const pesos = [
  { id: 1, measuredOn: '2026-10-01', weightKg: 70 },
  { id: 2, measuredOn: '2026-11-01', weightKg: 68.6 }
];
const membresia = {
  id: 1, memberId: 20, memberName: 'Luis', planId: 3, planName: 'Mensual', startDate: '2026-10-21', endDate: '2026-11-20',
  status: 'active', effectiveStatus: 'current', statusReason: null, statusChangedAt: null, createdAt: '2026-10-21T00:00:00Z'
};
const sede = (id: number, name: string) => ({ id, name, active: true, city: 'Duitama' });
const ingreso = (id: number, checkInAt: string, checkOutAt: string | null = null) => ({
  id, memberId: 20, memberName: 'Luis', branchId: 1, branchName: 'Centro', checkInAt, checkOutAt, autoClosed: false,
  registeredByMemberId: null, registeredByName: null
});

describe('InicioComponent', () => {
  let fixture: ComponentFixture<InicioComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function montar(
    reservas: object[] = [],
    datos: { ingresos?: object[]; sedes?: object[]; membresias?: object[]; sinRutina?: boolean } = {}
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
    http.expectOne('/api/workouts').flush(historial);
    http.expectOne((r) => r.url === '/api/bookings' && r.params.get('status') === 'confirmed').flush(reservas);
    http.expectOne('/api/memberships').flush(datos.membresias ?? [membresia]);
    http.expectOne('/api/branches').flush(datos.sedes ?? [sede(1, 'Centro')]);
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush(datos.sinRutina ? [] : [rutina]);
    if (!datos.sinRutina) http.expectOne('/api/routines/5').flush(detalle);
    await fixture.whenStable();
    fixture.detectChanges();
  }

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

  it('muestra la rutina activa con su resumen, sus ejercicios y el enlace a entrenar', async () => {
    await montar();

    expect(el().textContent).toContain('Fuerza A');
    expect(el().textContent).toContain('≈ 50 min');
    expect(el().textContent).toContain('≈ 380 kcal');
    expect(el().textContent).toContain('Fuerza · Intermedio');
    expect(el().textContent).toContain('De Ana Ruiz, tu entrenador');
    expect(el().textContent).toContain('Press banca');
    expect(el().textContent).toContain('3 × 12 · descanso 60 s');
    const empezar = el().querySelector<HTMLAnchorElement>('a[href="/rutinas/5/entrenar"]');
    expect(empezar?.textContent).toContain('Empezar entrenamiento');
  });

  it('invita a esperar la rutina cuando no hay una activa', async () => {
    await montar([], { sinRutina: true });

    expect(el().textContent).toContain('Aún no tienes una rutina activa');
  });

  it('muestra el plan con los días que le quedan', async () => {
    await montar();

    expect(el().textContent).toContain('Mensual');
    expect(el().textContent).toContain('13 días');
    expect(el().textContent).toContain('Vence el 20 nov');
  });

  it('sin membresía vigente lo dice', async () => {
    await montar([], { membresias: [] });

    expect(el().textContent).toContain('No tienes una membresía vigente');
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

  it('registra la entrada en la sede elegida y luego la salida', async () => {
    await montar([], { sedes: [sede(1, 'Centro'), sede(2, 'Norte')] });

    expect(el().querySelectorAll('select[name="sede"] option')).toHaveLength(2);
    const entrar = Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Registrar mi entrada')!;
    entrar.click();
    const post = http.expectOne({ method: 'POST', url: '/api/check-ins' });
    expect(post.request.body).toEqual({ branchId: 1 });
    post.flush(ingreso(9, '2026-11-07T22:42:00Z'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().textContent).toContain('Dentro');
    expect(el().textContent).toContain('Entraste a las 17:42');
    const salir = Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Registrar salida')!;
    salir.click();
    http.expectOne({ method: 'PATCH', url: '/api/check-ins/9/check-out' }).flush(ingreso(9, '2026-11-07T22:42:00Z', '2026-11-07T23:30:00Z'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().textContent).not.toContain('Dentro');
    expect(el().textContent).toContain('Registrar mi entrada');
  });

  it('muestra el error del servidor al registrar la entrada', async () => {
    await montar();

    const entrar = Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Registrar mi entrada')!;
    entrar.click();
    http.expectOne({ method: 'POST', url: '/api/check-ins' }).flush({ message: 'No tienes una membresía vigente.' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No tienes una membresía vigente.');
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

    const nombres = Array.from(el().querySelectorAll('.nf-proximas strong')).map((e) => e.textContent);
    expect(nombres).toEqual(['Zumba', 'Pilates', 'Yoga']);
  });

  it('avisa si no se pudo cargar el progreso y permite reintentar', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(InicioComponent);
    fixture.detectChanges();
    http.expectOne('/api/my-progress').flush({}, { status: 500, statusText: 'Error' });
    http.match(() => true).forEach((r) => r.flush([]));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No pudimos cargar tu información');
    const reintentar = Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === 'Reintentar')!;
    reintentar.click();
    http.expectOne('/api/my-progress').flush(progreso);
    http.match(() => true).forEach((r) => r.flush([]));
  });
});
