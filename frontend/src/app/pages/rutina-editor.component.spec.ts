import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { RutinaEditorComponent } from './rutina-editor.component';

const ASIGNACIONES = [
  { trainerMemberId: 1, trainerName: 'Tomás', clientMemberId: 20, clientName: 'Laura Gómez', assignedAt: '2026-11-01', active: true },
  { trainerMemberId: 1, trainerName: 'Tomás', clientMemberId: 21, clientName: 'Mateo Torres', assignedAt: '2026-11-01', active: true }
];

const EJERCICIOS = [
  { id: 1, scope: 'global', name: 'Sentadilla con barra', muscleGroup: 'Piernas', description: null, imageUrl: null, active: true },
  { id: 2, scope: 'own', name: 'Hip thrust', muscleGroup: 'Piernas', description: null, imageUrl: null, active: true },
  { id: 3, scope: 'global', name: 'Plancha', muscleGroup: 'Core', description: null, imageUrl: null, active: true }
];

describe('RutinaEditorComponent', () => {
  let fixture: ComponentFixture<RutinaEditorComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  function montar(opciones: { id?: string; alumno?: string } = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(opciones.id ? { id: opciones.id } : {}),
              queryParamMap: convertToParamMap(opciones.alumno ? { alumno: opciones.alumno } : {})
            }
          }
        }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RutinaEditorComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/exercises').flush(EJERCICIOS);
    http.expectOne((r) => r.url === '/api/trainer-assignments').flush(ASIGNACIONES);
  }

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const botonLibreria = (nombre: string) => el().querySelector<HTMLButtonElement>(`button[aria-label="Agregar ${nombre}"]`)!;
  const filas = () => el().querySelectorAll('.fila');
  const escribir = (selector: string, valor: string) => {
    const i = el().querySelector<HTMLInputElement>(selector)!;
    i.value = valor;
    i.dispatchEvent(new Event('input'));
  };
  const enviar = () => el().querySelector<HTMLFormElement>('form#form-rutina')!.dispatchEvent(new Event('submit'));

  it('muestra la biblioteca y agrega ejercicios con valores por defecto, sin repetirlos', async () => {
    montar();
    await estabilizar();
    expect(el().querySelector('h1')?.textContent).toContain('Crear rutina');
    expect(el().querySelectorAll('.biblioteca li')).toHaveLength(3);
    expect(el().textContent).toContain('Del gimnasio');
    botonLibreria('Hip thrust').click();
    await estabilizar();
    await estabilizar(); // ngModel escribe el valor del campo un ciclo después
    expect(filas()).toHaveLength(1);
    expect(filas()[0].querySelector<HTMLInputElement>('input[aria-label="Series de Hip thrust"]')?.value).toBe('3');
    expect(el().querySelectorAll('.biblioteca li')).toHaveLength(2);
    expect(el().textContent).toContain('1 ejercicio, en este orden');
  });

  it('reordena y quita ejercicios', async () => {
    montar();
    await estabilizar();
    botonLibreria('Hip thrust').click();
    botonLibreria('Plancha').click();
    await estabilizar();
    expect(filas()[0].textContent).toContain('Hip thrust');
    el().querySelector<HTMLButtonElement>('button[aria-label="Subir Plancha"]')!.click();
    await estabilizar();
    expect(filas()[0].textContent).toContain('Plancha');
    el().querySelector<HTMLButtonElement>('button[aria-label="Quitar Plancha"]')!.click();
    await estabilizar();
    expect(filas()).toHaveLength(1);
    expect(el().querySelectorAll('.biblioteca li')).toHaveLength(2);
  });

  it('valida junto a cada campo antes de enviar', async () => {
    montar();
    await estabilizar();
    enviar();
    await estabilizar();
    const textos = Array.from(el().querySelectorAll('.nf-error-campo')).map((n) => n.textContent);
    expect(textos).toContain('El nombre es obligatorio.');
    expect(textos).toContain('Selecciona el alumno.');
    expect(textos).toContain('Agrega al menos un ejercicio.');
    http.expectNone({ method: 'POST', url: '/api/routines' });
  });

  it('crea la rutina con los ejercicios numerados en orden y vuelve a la ficha del alumno', async () => {
    montar({ alumno: '20' });
    await estabilizar();
    const router = TestBed.inject(Router);
    const ir = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    escribir('input[name="nombre"]', 'Fuerza base');
    botonLibreria('Plancha').click();
    botonLibreria('Sentadilla con barra').click();
    await estabilizar();
    enviar();
    const req = http.expectOne({ method: 'POST', url: '/api/routines' });
    expect(req.request.body).toMatchObject({
      clientMemberId: 20,
      name: 'Fuerza base',
      category: null,
      exercises: [
        { exerciseId: 3, order: 1, series: 3, repetitions: 10, restSeconds: 60 },
        { exerciseId: 1, order: 2, series: 3, repetitions: 10, restSeconds: 60 }
      ]
    });
    req.flush({ id: 9, clientMemberId: 20 });
    expect(ir).toHaveBeenCalledWith(['/mis-alumnos', 20]);
  });

  it('muestra el error del API junto a su campo', async () => {
    montar({ alumno: '20' });
    await estabilizar();
    escribir('input[name="nombre"]', 'Fuerza base');
    botonLibreria('Plancha').click();
    await estabilizar();
    enviar();
    http
      .expectOne({ method: 'POST', url: '/api/routines' })
      .flush({ code: 'INVALID', field: 'estimatedMinutes', message: 'Los minutos van de 1 a 1440' }, { status: 400, statusText: 'Bad Request' });
    await estabilizar();
    expect(el().querySelector('.campos')?.textContent).toContain('Los minutos van de 1 a 1440');
  });

  it('crea un ejercicio del gimnasio y lo agrega a la rutina', async () => {
    montar();
    await estabilizar();
    Array.from(el().querySelectorAll<HTMLButtonElement>('aside button')).find((b) => b.textContent?.includes('Crear ejercicio del gimnasio'))!.click();
    await estabilizar();
    el().querySelector<HTMLButtonElement>('.nuevo-ejercicio .nf-boton')!.click();
    await estabilizar();
    expect(el().querySelector('.nuevo-ejercicio')?.textContent).toContain('El nombre es obligatorio.');
    escribir('input[name="nuevo-nombre"]', 'Remo con mancuerna');
    await estabilizar();
    el().querySelector<HTMLButtonElement>('.nuevo-ejercicio .nf-boton')!.click();
    const req = http.expectOne({ method: 'POST', url: '/api/exercises' });
    expect(req.request.body.name).toBe('Remo con mancuerna');
    req.flush({ id: 10, scope: 'own', name: 'Remo con mancuerna', muscleGroup: null, description: null, imageUrl: null, active: true });
    http.expectOne((r) => r.url === '/api/exercises' && r.method === 'GET').flush(EJERCICIOS);
    await estabilizar();
    expect(filas()).toHaveLength(1);
    expect(filas()[0].textContent).toContain('Remo con mancuerna');
  });

  it('carga la rutina al editar, con el alumno bloqueado, y la guarda con PUT', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }), queryParamMap: convertToParamMap({}) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RutinaEditorComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/exercises').flush(EJERCICIOS);
    http.expectOne((r) => r.url === '/api/trainer-assignments').flush(ASIGNACIONES);
    http.expectOne('/api/routines/7').flush({
      id: 7, clientMemberId: 20, name: 'Fuerza base', category: 'strength', level: 'beginner', estimatedMinutes: 45, estimatedKcal: 300,
      exercises: [
        { id: 2, exerciseId: 3, exerciseName: 'Plancha', muscleGroup: 'Core', imageUrl: null, order: 2, series: 3, repetitions: 30, restSeconds: 45 },
        { id: 1, exerciseId: 1, exerciseName: 'Sentadilla con barra', muscleGroup: 'Piernas', imageUrl: null, order: 1, series: 4, repetitions: 10, restSeconds: 90 }
      ]
    });
    await estabilizar();
    expect(el().querySelector('h1')?.textContent).toContain('Editar rutina');
    expect(el().querySelector<HTMLInputElement>('input[name="nombre"]')?.value).toBe('Fuerza base');
    expect(el().querySelector<HTMLSelectElement>('select[name="alumno"]')?.disabled).toBe(true);
    expect(filas()[0].textContent).toContain('Sentadilla con barra');
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    enviar();
    const req = http.expectOne({ method: 'PUT', url: '/api/routines/7' });
    expect(req.request.body.exercises[0]).toMatchObject({ exerciseId: 1, order: 1, series: 4 });
    req.flush({ id: 7, clientMemberId: 20 });
  });

  it('muestra el error si no se pueden cargar los alumnos', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({}), queryParamMap: convertToParamMap({}) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RutinaEditorComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/exercises').flush(EJERCICIOS);
    http.expectOne((r) => r.url === '/api/trainer-assignments').flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Sin permiso');
  });
});
