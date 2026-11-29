import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { EntrenarComponent } from './entrenar.component';

const ejercicio = (id: number, exerciseId: number, nombre: string, orden: number) => ({
  id, exerciseId, exerciseName: nombre, muscleGroup: 'Piernas', imageUrl: null, order: orden, series: 4, repetitions: 10, restSeconds: 90
});
const rutina = {
  id: 5, trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis', name: 'Pierna y glúteo',
  category: 'strength', level: 'intermediate', estimatedMinutes: 50, estimatedKcal: 380, createdAt: '2026-10-01T00:00:00Z',
  active: true,
  exercises: [ejercicio(51, 100, 'Sentadilla', 1), ejercicio(52, 101, 'Hip thrust', 2), ejercicio(53, 100, 'Sentadilla búlgara', 3)]
};
const detalleEjercicio = (id: number, description: string | null) => ({
  id, scope: 'global', name: 'x', muscleGroup: 'Piernas', description, imageUrl: null, active: true
});

describe('EntrenarComponent', () => {
  let fixture: ComponentFixture<EntrenarComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto)!;
  const estabilizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function montar(r: object = rutina) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EntrenarComponent);
    fixture.detectChanges();
    http.expectOne('/api/routines/5').flush(r);
    await estabilizar();
  }

  /** Atiende las descripciones: una petición por ejercicio distinto (100 y 101), no por cada paso. */
  async function descripciones() {
    http.expectOne('/api/exercises/100').flush(detalleEjercicio(100, 'Barra sobre los trapecios. Baja hasta el paralelo.'));
    http.expectOne('/api/exercises/101').flush(detalleEjercicio(101, null));
    await estabilizar();
  }

  afterEach(() => http.verify());

  it('pide una sola vez la descripción de cada ejercicio distinto al cargar, no en cada paso', async () => {
    await montar();
    await descripciones();

    expect(el().textContent).toContain('Barra sobre los trapecios');
    boton('Listo, siguiente').click();
    await estabilizar();
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Hip thrust');
    expect(el().textContent).toContain('Este ejercicio no tiene descripción.');
    // Avanzar de ejercicio no genera peticiones nuevas: http.verify() en afterEach lo comprueba.
  });

  it('muestra ejercicio, series, repeticiones y descanso, y el reloj corre en el front', async () => {
    await montar();
    await descripciones();

    expect(el().querySelector('h1')?.textContent).toContain('Pierna y glúteo');
    expect(el().textContent).toContain('Ejercicio 1 de 3');
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
    const datos = el().querySelector('.datos-serie')?.textContent?.replace(/\s+/g, ' ');
    expect(datos).toContain('Series4');
    expect(datos).toContain('Repeticiones10');
    expect(datos).toContain('Descanso90 s');
    expect(el().querySelector('.ejercicio-imagen')?.getAttribute('src')).toBe('/img/ejercicios/piernas.svg');
    expect(el().querySelector('[role="timer"]')?.textContent?.trim()).toBe('00:00');
  });

  it('«Listo, siguiente» marca el ejercicio, avanza e inicia el descanso; se puede saltar', async () => {
    await montar();
    await descripciones();

    boton('Listo, siguiente').click();
    await estabilizar();
    expect(el().textContent).toContain('1 de 3 listos');
    expect(el().querySelector('.descanso')?.textContent).toContain('90 s');
    boton('Saltar descanso').click();
    await estabilizar();
    expect(el().querySelector('.descanso')).toBeNull();
    boton('Anterior').click();
    await estabilizar();
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
  });

  it('muestra el anillo de progreso del descanso y «+15 s» suma 15 segundos al total', async () => {
    await montar();
    await descripciones();

    boton('Listo, siguiente').click();
    await estabilizar();
    const anillo = el().querySelector('.anillo');
    expect(anillo?.getAttribute('role')).toBe('progressbar');
    const totalAntes = Number(anillo?.getAttribute('aria-valuemax'));
    const restanteAntes = Number(anillo?.getAttribute('aria-valuenow'));
    expect(totalAntes).toBe(90);
    expect(restanteAntes).toBeGreaterThanOrEqual(89);
    // El desplazamiento dibuja la fracción restante: offset = C · (1 − restante/total).
    const c = 2 * Math.PI * 18;
    const offset = Number(anillo?.querySelector('.anillo-progreso')?.getAttribute('stroke-dashoffset'));
    expect(offset).toBeCloseTo(c * (1 - restanteAntes / totalAntes), 1);

    boton('+15 s').click();
    await estabilizar();
    const anilloDespues = el().querySelector('.anillo');
    expect(Number(anilloDespues?.getAttribute('aria-valuemax'))).toBe(totalAntes + 15);
    const restanteDespues = Number(anilloDespues?.getAttribute('aria-valuenow'));
    // El reloj real de 1 s puede descontar un segundo entre las dos lecturas.
    expect(restanteDespues - restanteAntes).toBeGreaterThanOrEqual(14);
    expect(restanteDespues - restanteAntes).toBeLessThanOrEqual(15);
    boton('Saltar descanso').click();
    await estabilizar();
    expect(el().querySelector('.anillo')).toBeNull();
  });

  it('la pausa muestra el estado con aria-pressed y se puede reanudar', async () => {
    await montar();
    await descripciones();

    boton('Pausar').click();
    await estabilizar();
    expect(boton('Reanudar').getAttribute('aria-pressed')).toBe('true');
    expect(el().textContent).toContain('Pausado: el cronómetro está detenido.');
    boton('Reanudar').click();
    await estabilizar();
    expect(boton('Pausar').getAttribute('aria-pressed')).toBe('false');
    expect(el().textContent).not.toContain('Pausado: el cronómetro está detenido.');
  });

  it('al terminar muestra el resumen con tiempo total y series completadas', async () => {
    await montar();
    await descripciones();

    boton('Listo, siguiente').click();
    await estabilizar();
    boton('Terminar entrenamiento').click();
    http.expectOne({ method: 'POST', url: '/api/workouts' })
      .flush({ id: 1, routineId: 5, routineName: 'Pierna y glúteo', performedOn: '2026-11-28', createdAt: '', exercises: [] });
    await estabilizar();

    const resumen = el().querySelector('.datos-serie')?.textContent?.replace(/\s+/g, ' ');
    expect(resumen).toContain('Tiempo total');
    expect(resumen).toContain('Ejercicios listos1 de 3');
    expect(resumen).toContain('Series completadas4');
  });

  it('no deja terminar sin ejercicios marcados', async () => {
    await montar();
    await descripciones();

    expect(boton('Terminar entrenamiento').disabled).toBe(true);
    expect(el().textContent).toContain('Marca al menos un ejercicio');
  });

  it('al terminar envía POST /workouts solo con los ejercicios marcados', async () => {
    await montar();
    await descripciones();

    boton('Listo, siguiente').click();
    await estabilizar();
    boton('Terminar entrenamiento').click();
    const post = http.expectOne({ method: 'POST', url: '/api/workouts' });
    expect(post.request.body).toEqual({ routineId: 5, completedExerciseIds: [51] });
    post.flush({ id: 1, routineId: 5, routineName: 'Pierna y glúteo', performedOn: '2026-11-28', createdAt: '', exercises: [] });
    await estabilizar();

    expect(el().querySelector('#t-fin')?.textContent).toContain('Entrenamiento guardado');
    expect(el().textContent).toContain('Marcaste 1 de 3 ejercicios');
  });

  it('muestra el error del servidor al guardar y deja reintentar', async () => {
    await montar();
    await descripciones();

    boton('Listo, siguiente').click();
    await estabilizar();
    boton('Terminar entrenamiento').click();
    http.expectOne('/api/workouts').flush({ message: 'La rutina está archivada.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('La rutina está archivada.');
    expect(boton('Terminar entrenamiento').disabled).toBe(false);
  });

  it('si una descripción falla, el resto de la pantalla sigue funcionando', async () => {
    await montar();
    http.expectOne('/api/exercises/100').flush({}, { status: 500, statusText: 'Error' });
    http.expectOne('/api/exercises/101').flush(detalleEjercicio(101, 'Empuja con la cadera.'));
    await estabilizar();

    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
    expect(el().textContent).toContain('Este ejercicio no tiene descripción.');
  });

  it('no deja entrenar una rutina archivada', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EntrenarComponent);
    fixture.detectChanges();
    http.expectOne('/api/routines/5').flush({ ...rutina, active: false });
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('archivada');
  });

  it('avisa si la rutina no existe', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '5' }) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EntrenarComponent);
    fixture.detectChanges();
    http.expectOne('/api/routines/5').flush({}, { status: 404, statusText: 'Not Found' });
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No encontramos esa rutina');
  });
});
