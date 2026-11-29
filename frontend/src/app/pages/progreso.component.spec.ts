import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { fechaCorta, marcasDePeso, ProgresoComponent } from './progreso.component';

const progreso = {
  today: '2026-11-07', streak: 3, weeklyGoal: 4, weekCount: 2, weekStart: '2026-11-02', weekEnd: '2026-11-08',
  totalWorkouts: 12
};
const rutina = {
  id: 5, trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis', name: 'Fuerza A',
  category: 'strength', level: null, estimatedMinutes: null, estimatedKcal: null, createdAt: '2026-10-01T00:00:00Z',
  active: true, exerciseCount: 2
};
const detalle = {
  ...rutina,
  exercises: [
    { id: 51, exerciseId: 100, exerciseName: 'Press banca', muscleGroup: 'Pecho', imageUrl: null, order: 1, series: 3,
      repetitions: 12, restSeconds: 60 },
    { id: 52, exerciseId: 101, exerciseName: 'Sentadilla', muscleGroup: 'Piernas', imageUrl: null, order: 2, series: 4,
      repetitions: 8, restSeconds: 90 }
  ]
};
const historial = [{ id: 1, routineId: 5, routineName: 'Fuerza A', performedOn: '2026-11-06', completedCount: 1, totalCount: 2 }];

describe('ProgresoComponent', () => {
  let fixture: ComponentFixture<ProgresoComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function montar(rutinas: object[] = [rutina], p: object = progreso, hist: object[] = historial, pesos: object[] = []) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProgresoComponent);
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: '/api/my-progress' }).flush(p);
    http.expectOne({ method: 'GET', url: '/api/workouts' }).flush(hist);
    http.expectOne({ method: 'GET', url: '/api/body-weight' }).flush(pesos);
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush(rutinas);
    await estabilizar();
  }

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  interface Interno {
    elegirRutina(id: number | null): void;
    marcar(id: number, v: boolean): void;
    registrar(): void;
    fecha: string;
  }
  const interno = () => fixture.componentInstance as unknown as Interno;
  const clic = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto)!.click();

  async function abrirRutina() {
    interno().elegirRutina(5);
    http.expectOne({ method: 'GET', url: '/api/routines/5' }).flush(detalle);
    await estabilizar();
  }

  it('muestra la racha, el avance de la semana frente a la meta y el historial', async () => {
    await montar();
    expect(el().querySelector('[data-testid="racha"]')?.textContent?.trim()).toBe('3');
    expect(el().querySelector('[data-testid="semana"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 / 4');
    expect(el().querySelector('progress')?.getAttribute('ng-reflect-value') ?? el().querySelector('progress')?.value).toBeTruthy();
    expect(el().querySelector<HTMLProgressElement>('progress')!.value).toBe(50);
    expect(el().textContent).toContain('06/11/2026');
    expect(el().textContent).toContain('1 de 2');
  });

  it('dibuja el peso corporal con el último registro y el cambio desde el primero', async () => {
    await montar([rutina], progreso, historial, [
      { id: 1, measuredOn: '2026-09-20', weightKg: 66.1 },
      { id: 2, measuredOn: '2026-10-20', weightKg: 65.0 },
      { id: 3, measuredOn: '2026-11-05', weightKg: 64.2 }
    ]);
    expect(el().querySelector('[data-testid="peso-actual"]')?.textContent).toContain('64.2');
    const cambio = el().querySelector('[data-testid="peso-cambio"]')?.textContent?.replace(/\s+/g, ' ');
    expect(cambio).toContain('Cambio en este periodo: -1.9 kg');
    expect(cambio).toContain('de 66.1 kg el 20 sep 2026 a 64.2 kg el 5 nov 2026');
    expect(el().textContent).toContain('Peso actual, registrado el 5 nov 2026');
    expect(el().querySelectorAll('svg.grafica circle')).toHaveLength(3);
    clic('6 meses');
    await estabilizar();
    expect(el().querySelector('[aria-label="Rango del gráfico"] [aria-pressed="true"]')?.textContent?.trim()).toBe('6 meses');
  });

  describe('gráfica de peso', () => {
    const pesos = [
      { id: 1, measuredOn: '2026-09-20', weightKg: 66.1 },
      { id: 2, measuredOn: '2026-10-20', weightKg: 65.0 },
      { id: 3, measuredOn: '2026-11-05', weightKg: 64.2 }
    ];
    const textos = (selector: string) => Array.from(el().querySelectorAll(selector)).map((t) => t.textContent?.trim());

    it('tiene ejes con valores de kg, la fecha inicial y la final, y una descripción para lectores de pantalla', async () => {
      await montar([rutina], progreso, historial, pesos);

      expect(textos('svg.grafica .eje-y')).toEqual(['64', '65', '66', '67']);
      expect(textos('svg.grafica .eje-x')).toEqual(['20 sep 2026', '5 nov 2026']);
      expect(el().querySelector('svg.grafica .titulo-eje')?.textContent).toBe('kg');
      expect(el().querySelectorAll('svg.grafica line.eje')).toHaveLength(2);
      expect(el().querySelector('svg.grafica')?.getAttribute('aria-label')).toBe(
        'Evolución del peso: de 66.1 kg el 20 sep 2026 a 64.2 kg el 5 nov 2026'
      );
    });

    it('escribe el peso actual y el cambio, y el cambio sigue al periodo elegido', async () => {
      await montar([rutina], progreso, historial, [{ id: 0, measuredOn: '2026-05-01', weightKg: 70 }, ...pesos]);

      // 3 meses: no incluye el registro de mayo.
      expect(el().querySelector('[data-testid="peso-actual"]')?.textContent).toContain('64.2');
      expect(el().querySelector('[data-testid="peso-cambio"]')?.textContent).toContain('-1.9 kg');
      clic('Todo');
      await estabilizar();
      expect(el().querySelector('[data-testid="peso-cambio"]')?.textContent?.replace(/\s+/g, ' ')).toContain(
        'Cambio en este periodo: -5.8 kg (de 70 kg el 1 may 2026 a 64.2 kg el 5 nov 2026)'
      );
    });

    it('un aumento lleva el signo +', async () => {
      await montar([rutina], progreso, historial, [
        { id: 1, measuredOn: '2026-10-01', weightKg: 60 },
        { id: 2, measuredOn: '2026-11-01', weightKg: 61.5 }
      ]);

      expect(el().querySelector('[data-testid="peso-cambio"]')?.textContent).toContain('+1.5 kg');
    });

    it('con un solo registro escribe el peso actual y explica por qué no hay gráfica', async () => {
      await montar([rutina], progreso, historial, [{ id: 1, measuredOn: '2026-11-05', weightKg: 64.2 }]);

      expect(el().textContent).toContain('Peso actual, registrado el 5 nov 2026');
      expect(el().querySelector('[data-testid="peso-cambio"]')).toBeNull();
      expect(el().querySelector('svg.grafica')).toBeNull();
      expect(el().textContent).toContain('Con dos registros o más se dibuja tu evolución');
    });

    it('si el periodo elegido deja menos de dos registros, sugiere ampliarlo', async () => {
      await montar([rutina], progreso, historial, [
        { id: 1, measuredOn: '2026-05-01', weightKg: 70 },
        { id: 2, measuredOn: '2026-11-05', weightKg: 64 }
      ]);

      expect(el().querySelector('svg.grafica')).toBeNull();
      expect(el().textContent).toContain('Hay menos de dos registros en este periodo');
    });

    it('marcasDePeso elige pasos redondos que cubren los valores', () => {
      expect(marcasDePeso(64.2, 66.1)).toEqual([64, 65, 66, 67]);
      expect(marcasDePeso(70, 70)).toEqual([70, 70.5]);
      expect(marcasDePeso(60, 90)).toEqual([60, 70, 80, 90]);
      expect(marcasDePeso(58.2, 59.1)).toEqual([58, 58.5, 59, 59.5]);
    });

    it('fechaCorta no depende del idioma del navegador', () => {
      expect(fechaCorta('2026-11-05')).toBe('5 nov 2026');
      expect(fechaCorta('2026-01-31')).toBe('31 ene 2026');
    });
  });

  it('explica en una línea qué cuenta la racha y en qué se diferencia del calendario de entradas', async () => {
    await montar();
    const texto = el().querySelector('[data-testid="explicacion-racha"]')?.textContent?.replace(/\s+/g, ' ');
    expect(texto).toContain('La racha cuenta los días seguidos en los que guardaste un entrenamiento');
    expect(texto).toContain('días en que registraste tu entrada');
  });

  it('el registro manual queda plegado como «¿Entrenaste sin la app?» y no hay un segundo «Registrar un entrenamiento»', async () => {
    await montar();
    const plegable = el().querySelector<HTMLDetailsElement>('[data-testid="sin-la-app"]')!;
    expect(plegable.open).toBe(false);
    expect(plegable.querySelector('summary')?.textContent?.trim()).toBe('¿Entrenaste sin la app?');
    expect(el().textContent).not.toContain('Registrar un entrenamiento');
    expect(plegable.querySelector('form')).not.toBeNull();
  });

  it('el rango de 3 meses deja fuera los registros más viejos', async () => {
    await montar([rutina], progreso, historial, [
      { id: 1, measuredOn: '2026-05-01', weightKg: 70 },
      { id: 2, measuredOn: '2026-10-20', weightKg: 65 },
      { id: 3, measuredOn: '2026-11-05', weightKg: 64 }
    ]);
    expect(el().querySelectorAll('svg.grafica circle')).toHaveLength(2);
    clic('Todo');
    await estabilizar();
    expect(el().querySelectorAll('svg.grafica circle')).toHaveLength(3);
  });

  it('sin registros de peso invita a guardar el primero y valida el rango antes de enviar', async () => {
    await montar();
    expect(el().textContent).toContain('Aún no has registrado tu peso');
    expect(el().querySelector('svg.grafica')).toBeNull();
    const c = fixture.componentInstance as unknown as { pesoNuevo: number | null; guardarPeso(): void };
    c.pesoNuevo = 5;
    c.guardarPeso();
    await estabilizar();
    expect(el().textContent).toContain('El peso va de 20 a 500 kg.');
  });

  it('guarda el peso con POST /body-weight y recarga la evolución', async () => {
    await montar();
    const c = fixture.componentInstance as unknown as { pesoNuevo: number | null; guardarPeso(): void };
    c.pesoNuevo = 64.2;
    c.guardarPeso();
    const post = http.expectOne({ method: 'POST', url: '/api/body-weight' });
    expect(post.request.body).toEqual({ weightKg: 64.2 });
    post.flush({ id: 1, measuredOn: '2026-11-07', weightKg: 64.2 });
    http.expectOne({ method: 'GET', url: '/api/body-weight' }).flush([{ id: 1, measuredOn: '2026-11-07', weightKg: 64.2 }]);
    await estabilizar();
    expect(el().textContent).toContain('Peso guardado.');
    expect(el().querySelector('[data-testid="peso-actual"]')?.textContent).toContain('64.2');
  });

  it('si supera la meta semanal dice «Meta cumplida» y no «7 / 3»', async () => {
    await montar([], { ...progreso, weeklyGoal: 3, weekCount: 7 }, []);
    const semana = el().querySelector('[data-testid="semana"]')!.textContent!;
    expect(semana).toContain('Meta cumplida');
    expect(semana).not.toContain('7 / 3');
    expect(el().textContent).toContain('7 entrenamientos esta semana');
  });

  it('invita a empezar cuando la racha es cero y no hay meta', async () => {
    await montar([], { ...progreso, streak: 0, weeklyGoal: null, weekCount: 0, totalWorkouts: 0 }, []);
    expect(el().textContent).toContain('Entrena hoy para empezar una racha');
    expect(el().querySelector('progress')).toBeNull();
    expect(el().textContent).toContain('Todavía no has registrado entrenamientos');
    expect(el().textContent).toContain('te asigne una rutina');
  });

  it('fija y quita la meta semanal', async () => {
    await montar();
    clic('6');
    const put = http.expectOne({ method: 'PUT', url: '/api/my-goal' });
    expect(put.request.body).toEqual({ weeklyGoal: 6 });
    put.flush({ ...progreso, weeklyGoal: 6 });
    await estabilizar();
    expect(el().querySelector('[data-testid="semana"]')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 / 6');
    clic('Quitar meta');
    const quitar = http.expectOne({ method: 'PUT', url: '/api/my-goal' });
    expect(quitar.request.body).toEqual({ weeklyGoal: null });
    quitar.flush({ ...progreso, weeklyGoal: null });
    await estabilizar();
    expect(el().querySelector('progress')).toBeNull();
  });

  it('registra un entrenamiento con los ejercicios marcados y actualiza racha e historial', async () => {
    await montar();
    await abrirRutina();
    expect(el().querySelectorAll('.nf-checklist li')).toHaveLength(2);
    interno().marcar(52, true);
    interno().registrar();
    const post = http.expectOne({ method: 'POST', url: '/api/workouts' });
    expect(post.request.body).toEqual({ routineId: 5, completedExerciseIds: [52] });
    post.flush({ id: 9 }, { status: 201, statusText: 'Created' });
    http.expectOne({ method: 'GET', url: '/api/my-progress' }).flush({ ...progreso, streak: 4 });
    http.expectOne({ method: 'GET', url: '/api/workouts' }).flush(historial);
    await estabilizar();
    expect(el().querySelector('[role="status"]')?.textContent).toContain('Entrenamiento registrado');
    expect(el().querySelector('[data-testid="racha"]')?.textContent?.trim()).toBe('4');
  });

  it('"Marcar todos" selecciona cada ejercicio', async () => {
    await montar();
    await abrirRutina();
    clic('Marcar todos');
    await estabilizar();
    expect(Array.from(el().querySelectorAll<HTMLInputElement>('.nf-checklist input')).every((i) => i.checked)).toBe(true);
    interno().registrar();
    expect(http.expectOne({ method: 'POST', url: '/api/workouts' }).request.body.completedExerciseIds).toEqual([51, 52]);
  });

  it('valida rutina, ejercicios y fecha antes de enviar', async () => {
    await montar();
    interno().registrar();
    await estabilizar();
    expect(el().querySelector('.nf-error-campo')?.textContent).toContain('Selecciona la rutina');
    await abrirRutina();
    interno().registrar();
    await estabilizar();
    expect(el().querySelector('.nf-error-campo')?.textContent).toContain('Marca al menos un ejercicio');
    interno().marcar(51, true);
    interno().fecha = '2026-11-08';
    interno().registrar();
    await estabilizar();
    expect(el().querySelector('.nf-error-campo')?.textContent).toContain('fecha futura');
    http.expectNone({ method: 'POST', url: '/api/workouts' });
  });

  it('muestra el error del servidor, por ejemplo si la rutina se archivó', async () => {
    await montar();
    await abrirRutina();
    interno().marcar(51, true);
    interno().registrar();
    http.expectOne({ method: 'POST', url: '/api/workouts' }).flush(
      { code: 'ROUTINE_ARCHIVED', field: 'routineId', message: 'La rutina está archivada: ya no admite entrenamientos' },
      { status: 409, statusText: 'Conflict' }
    );
    await estabilizar();
    expect(el().querySelector('.nf-error-campo')?.textContent).toContain('archivada');
  });
});
