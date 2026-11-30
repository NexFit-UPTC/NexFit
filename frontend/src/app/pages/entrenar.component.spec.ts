import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { SessionService } from '../core/session.service';
import { EntrenarComponent, sinRepeticiones } from './entrenar.component';

const ejercicio = (id: number, exerciseId: number, nombre: string, orden: number, extra: object = {}) => ({
  id, exerciseId, exerciseName: nombre, muscleGroup: 'Piernas', imageUrl: null, order: orden, series: 4, repetitions: 10, restSeconds: 90, ...extra
});
const rutina = {
  id: 5, trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis', name: 'Pierna y glúteo',
  category: 'strength', level: 'intermediate', estimatedMinutes: 45, estimatedKcal: 380, createdAt: '2026-10-01T00:00:00Z',
  active: true,
  exercises: [ejercicio(51, 100, 'Sentadilla', 1), ejercicio(52, 101, 'Hip thrust', 2), ejercicio(53, 100, 'Sentadilla búlgara', 3)]
};
/** Cinco ejercicios de 2 series, para recorrer el flujo completo. */
const rutinaDeCinco = {
  ...rutina,
  exercises: [1, 2, 3, 4, 5].map((n) => ejercicio(50 + n, 100 + n, `Ejercicio ${n}`, n, { series: 2 }))
};
const detalleEjercicio = (id: number, description: string | null) => ({
  id, scope: 'global', name: 'x', muscleGroup: 'Piernas', description, imageUrl: null, active: true
});
const guardado = { id: 1, routineId: 5, routineName: 'Pierna y glúteo', performedOn: '2026-11-28', createdAt: '', exercises: [] };

describe('EntrenarComponent', () => {
  let fixture: ComponentFixture<EntrenarComponent>;
  let http: HttpTestingController;
  let navegar: ReturnType<typeof vi.spyOn>;
  const el = () => fixture.nativeElement as HTMLElement;
  const botones = () => Array.from(el().querySelectorAll<HTMLButtonElement>('button'));
  const boton = (texto: string) => botones().find((b) => b.textContent?.trim() === texto)!;
  const botonQueEmpieza = (texto: string) => botones().find((b) => b.textContent?.trim().startsWith(texto));
  const estabilizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  /** Pulsa y deja pintar. */
  const pulsar = async (b: HTMLButtonElement | undefined) => {
    b!.click();
    await estabilizar();
  };
  const listo = () => pulsar(botonQueEmpieza('Listo: serie'));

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
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(EntrenarComponent);
    fixture.detectChanges();
    http.expectOne('/api/routines/5').flush(r);
    await estabilizar();
  }

  /** Atiende las descripciones: una petición por ejercicio distinto, no por cada paso. */
  async function descripciones(ids: number[] = [100, 101]) {
    ids.forEach((id) => http.expectOne(`/api/exercises/${id}`).flush(detalleEjercicio(id, id === 100 ? 'Barra sobre los trapecios. Baja hasta el paralelo.' : null)));
    await estabilizar();
  }

  /** Marca todas las series del ejercicio en pantalla, saltando cada descanso. */
  async function completarEjercicioEnPantalla(series: number) {
    for (let s = 0; s < series; s++) {
      await listo();
      if (el().querySelector('.descanso')) await pulsar(boton('Saltar descanso'));
    }
  }

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  it('pide una sola vez la descripción de cada ejercicio distinto al cargar, no en cada paso', async () => {
    await montar();
    await descripciones();

    expect(el().textContent).toContain('Barra sobre los trapecios');
    await listo();
    await pulsar(boton('Saltar descanso'));
    await listo();
    // Avanzar de serie no genera peticiones nuevas: http.verify() en afterEach lo comprueba.
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
  });

  it('muestra ejercicio, serie, repeticiones y descanso, y el estimado como «≈ 45 min»', async () => {
    await montar();
    await descripciones();

    expect(el().querySelector('h1')?.textContent).toContain('Pierna y glúteo');
    expect(el().textContent).toContain('Estimado ≈ 45 min');
    expect(el().textContent).not.toContain('45:00');
    expect(el().textContent).toContain('Ejercicio 1 de 3');
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
    expect(el().textContent).toContain('Serie 1 de 4');
    const datos = el().querySelector('.datos-serie')?.textContent?.replace(/\s+/g, ' ');
    expect(datos).toContain('Series4');
    expect(datos).toContain('Repeticiones10');
    expect(datos).toContain('Descanso90 s');
    // Dos fotos reales (posición inicial y final) que se alternan; la primera es la visible (NEX-162).
    const fotos = [...el().querySelectorAll('.ejercicio-fotos img')].map((i) => i.getAttribute('src'));
    expect(fotos).toEqual(['/img/fotos/ejercicios/sentadilla-barra-0.jpg', '/img/fotos/ejercicios/sentadilla-barra-1.jpg']);
    expect(el().querySelector('.ejercicio-fotos img.visible')?.getAttribute('alt')).toBe('Persona haciendo Sentadilla');
  });

  it('el cronómetro empieza cuando la rutina cargó, no antes', async () => {
    vi.useFakeTimers();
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

    vi.advanceTimersByTime(5000); // la rutina aún no llegó
    http.expectOne('/api/routines/5').flush(rutina);
    vi.advanceTimersByTime(2000); // llegó la rutina, faltan las descripciones
    http.expectOne('/api/exercises/100').flush(detalleEjercicio(100, null));
    http.expectOne('/api/exercises/101').flush(detalleEjercicio(101, null));
    fixture.detectChanges();
    expect(el().querySelector('[role="timer"]')?.textContent?.trim()).toBe('00:00');

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();
    expect(el().querySelector('[role="timer"]')?.textContent?.trim()).toBe('00:03');
  });

  it('marca las series una por una y descansa entre series; el descanso se puede saltar', async () => {
    await montar();
    await descripciones();

    await listo();
    expect(el().textContent).toContain('Serie 2 de 4');
    expect(el().querySelector('.descanso')?.textContent).toContain('Descansa o salta el descanso');
    expect(el().querySelector('.descanso')?.textContent).toContain('Entre series');
    expect(el().querySelector('.descanso')?.textContent).toContain('90 s');
    expect(el().textContent).toContain('0 de 3 listos');

    await pulsar(boton('Saltar descanso'));
    expect(el().querySelector('.descanso')).toBeNull();
    expect(botonQueEmpieza('Listo: serie 2')).toBeDefined();
  });

  it('durante el descanso no hay «Listo» y marcar a la fuerza no cuenta la serie', async () => {
    await montar();
    await descripciones();

    await listo();
    expect(botonQueEmpieza('Listo')).toBeUndefined();
    expect(boton('Saltar descanso')).toBeDefined();
    (fixture.componentInstance as unknown as { listo(): void }).listo();
    await estabilizar();
    expect(el().textContent).toContain('Serie 2 de 4');
    expect(el().querySelectorAll('.series-pasos li.hecho').length).toBe(1);
  });

  it('al terminar un ejercicio pasa al siguiente con descanso entre ejercicios', async () => {
    await montar();
    await descripciones();

    await completarEjercicioEnPantalla(3);
    await listo(); // cuarta serie
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Hip thrust');
    expect(el().querySelector('.descanso')?.textContent).toContain('Entre ejercicios');
    expect(el().textContent).toContain('1 de 3 listos');
  });

  it('un ejercicio terminado no se puede volver a marcar', async () => {
    await montar();
    await descripciones();

    await completarEjercicioEnPantalla(4);
    await pulsar(boton('Anterior'));
    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
    expect(el().textContent).toContain('Ejercicio completo');
    expect(boton('Ejercicio ya hecho').disabled).toBe(true);
    expect(botonQueEmpieza('Listo')).toBeUndefined();

    (fixture.componentInstance as unknown as { listo(): void }).listo();
    await estabilizar();
    expect(el().textContent).toContain('1 de 3 listos');
    expect(el().querySelectorAll('.series-pasos li.hecho').length).toBe(4);
  });

  it('recorre una rutina de cinco ejercicios, muestra el cierre y guarda una sola vez aunque se haga doble clic', async () => {
    await montar(rutinaDeCinco);
    await descripciones([101, 102, 103, 104, 105]);

    for (let n = 1; n <= 5; n++) {
      expect(el().querySelector('#t-ejercicio')?.textContent).toContain(`Ejercicio ${n}`);
      await completarEjercicioEnPantalla(2);
    }
    expect(el().querySelector('#t-cierre')?.textContent).toContain('Terminaste todos los ejercicios');
    expect(el().querySelector('.entrenando')).toBeNull();

    const guardar = boton('Guardar entrenamiento');
    guardar.click();
    guardar.click();
    const post = http.expectOne({ method: 'POST', url: '/api/workouts' });
    expect(post.request.body).toEqual({ routineId: 5, completedExerciseIds: [51, 52, 53, 54, 55] });
    post.flush(guardado);
    await estabilizar();

    expect(el().querySelector('#t-fin')?.textContent).toContain('Entrenamiento guardado');
    expect(el().textContent).toContain('Marcaste 5 de 5 ejercicios');
  });

  it('el botón lateral termina antes y guarda solo los ejercicios completos, no una serie suelta', async () => {
    await montar();
    await descripciones();

    await completarEjercicioEnPantalla(4);
    await listo(); // una sola serie del segundo ejercicio
    await pulsar(boton('Terminar entrenamiento'));
    const post = http.expectOne({ method: 'POST', url: '/api/workouts' });
    expect(post.request.body).toEqual({ routineId: 5, completedExerciseIds: [51] });
    post.flush(guardado);
    await estabilizar();
    expect(el().textContent).toContain('Marcaste 1 de 3 ejercicios');
  });

  it('no deja terminar sin ejercicios completos', async () => {
    await montar();
    await descripciones();

    expect(boton('Terminar entrenamiento').disabled).toBe(true);
    expect(el().textContent).toContain('Termina al menos un ejercicio');
  });

  it('muestra el error del servidor al guardar y deja reintentar', async () => {
    await montar(rutinaDeCinco);
    await descripciones([101, 102, 103, 104, 105]);
    for (let n = 1; n <= 5; n++) await completarEjercicioEnPantalla(2);

    await pulsar(boton('Guardar entrenamiento'));
    http.expectOne('/api/workouts').flush({ message: 'La rutina está archivada.' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('La rutina está archivada.');
    expect(boton('Guardar entrenamiento').disabled).toBe(false);
  });

  describe('Salir', () => {
    it('sin nada marcado no pregunta y vuelve a Inicio', async () => {
      await montar();
      await descripciones();

      await pulsar(boton('Salir'));
      expect(el().querySelector('[role="dialog"]')).toBeNull();
      expect(navegar).toHaveBeenCalledWith('/inicio');
    });

    it('con una serie marcada pide confirmación en un diálogo propio, con el foco en «Seguir entrenando»', async () => {
      await montar();
      await descripciones();
      await listo();

      await pulsar(boton('Salir'));
      await new Promise((r) => setTimeout(r));
      const dialogo = el().querySelector('[role="dialog"]')!;
      expect(dialogo.getAttribute('aria-modal')).toBe('true');
      expect(dialogo.textContent).toContain('¿Salir sin guardar?');
      expect(navegar).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(boton('Seguir entrenando'));
    });

    it('Escape cierra el diálogo, devuelve el foco a «Salir» y no pierde el progreso', async () => {
      await montar();
      await descripciones();
      await listo();
      await pulsar(boton('Salir'));
      await new Promise((r) => setTimeout(r));

      el().querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await estabilizar();
      await new Promise((r) => setTimeout(r));
      expect(el().querySelector('[role="dialog"]')).toBeNull();
      expect(document.activeElement).toBe(boton('Salir'));
      expect(navegar).not.toHaveBeenCalled();
      expect(el().textContent).toContain('Serie 2 de 4');
    });

    it('Tab y Mayús+Tab dan la vuelta dentro del diálogo', async () => {
      await montar();
      await descripciones();
      await listo();
      await pulsar(boton('Salir'));
      await new Promise((r) => setTimeout(r));
      const dialogo = el().querySelector('[role="dialog"]')!;

      boton('Salir sin guardar').focus();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      dialogo.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(boton('Seguir entrenando'));

      const atras = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
      dialogo.dispatchEvent(atras);
      expect(atras.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(boton('Salir sin guardar'));
    });

    it('«Salir sin guardar» vuelve a Inicio y «Seguir entrenando» se queda', async () => {
      await montar();
      await descripciones();
      await listo();
      await pulsar(boton('Salir'));
      await pulsar(boton('Seguir entrenando'));
      expect(el().querySelector('[role="dialog"]')).toBeNull();
      expect(navegar).not.toHaveBeenCalled();

      await pulsar(boton('Salir'));
      await pulsar(boton('Salir sin guardar'));
      expect(navegar).toHaveBeenCalledWith('/inicio');
    });
  });

  describe('salir por otro camino (Atrás, menú, recargar, sesión vencida)', () => {
    const pantalla = () => fixture.componentInstance as unknown as { puedeSalir(): boolean | Promise<boolean> };
    const antesDeRecargar = () => {
      const evento = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(evento);
      return evento.defaultPrevented;
    };

    it('sin nada marcado deja salir sin preguntar y no avisa al recargar', async () => {
      await montar();
      await descripciones();

      expect(pantalla().puedeSalir()).toBe(true);
      expect(antesDeRecargar()).toBe(false);
    });

    it('con una serie marcada pregunta; «Seguir entrenando» cancela la salida y «Salir sin guardar» la permite', async () => {
      await montar();
      await descripciones();
      await listo();

      const primera = pantalla().puedeSalir() as Promise<boolean>;
      await estabilizar();
      expect(el().querySelector('[role="dialog"]')).not.toBeNull();
      await pulsar(boton('Seguir entrenando'));
      expect(await primera).toBe(false);

      const segunda = pantalla().puedeSalir() as Promise<boolean>;
      await estabilizar();
      await pulsar(boton('Salir sin guardar'));
      expect(await segunda).toBe(true);
      expect(navegar).not.toHaveBeenCalled(); // la navegación ya estaba en marcha: solo se deja continuar
    });

    it('Escape durante una salida en marcha la cancela', async () => {
      await montar();
      await descripciones();
      await listo();

      const salida = pantalla().puedeSalir() as Promise<boolean>;
      await estabilizar();
      el().querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(await salida).toBe(false);
    });

    it('recargar o cerrar la pestaña con series sin guardar hace que el navegador pregunte', async () => {
      await montar();
      await descripciones();
      await listo();

      expect(antesDeRecargar()).toBe(true);
    });

    it('con la sesión vencida no pregunta: no hay cómo guardar y el interceptor ya manda al login', async () => {
      await montar();
      await descripciones();
      await listo();
      TestBed.inject(SessionService).estado.set('anonimo');

      expect(pantalla().puedeSalir()).toBe(true);
      expect(antesDeRecargar()).toBe(false);
    });

    it('después de guardar deja salir (Atrás desde «Entrenamiento guardado» no pregunta)', async () => {
      await montar(rutinaDeCinco);
      await descripciones([101, 102, 103, 104, 105]);
      for (let n = 1; n <= 5; n++) await completarEjercicioEnPantalla(2);
      await pulsar(boton('Guardar entrenamiento'));
      http.expectOne('/api/workouts').flush(guardado);
      await estabilizar();

      expect(pantalla().puedeSalir()).toBe(true);
      expect(antesDeRecargar()).toBe(false);
    });

    it('la ruta protege la salida con entrenandoGuard', async () => {
      const { routes } = await import('../app.routes');
      const hijos = routes.flatMap((r) => r.children ?? []);
      expect(hijos.find((r) => r.path === 'rutinas/:id/entrenar')?.canDeactivate?.length).toBe(1);
    });
  });

  describe('cardio y movilidad', () => {
    it('la regla usa el grupo muscular, sin importar tildes ni mayúsculas', () => {
      expect(sinRepeticiones('Cardio')).toBe(true);
      expect(sinRepeticiones('Movilidad')).toBe(true);
      expect(sinRepeticiones(' movilidad ')).toBe(true);
      expect(sinRepeticiones('Core')).toBe(false);
      expect(sinRepeticiones('Piernas')).toBe(false);
      expect(sinRepeticiones(null)).toBe(false);
    });

    it('muestra solo las series, sin repeticiones, en la pantalla y en la lista', async () => {
      await montar({
        ...rutina,
        category: 'cardio',
        exercises: [
          ejercicio(61, 100, 'Trote en cinta', 1, { muscleGroup: 'Cardio', series: 3, repetitions: 8 }),
          ejercicio(62, 101, 'Crunch abdominal', 2, { muscleGroup: 'Core', series: 3, repetitions: 12 })
        ]
      });
      await descripciones();

      const datos = el().querySelector('.datos-serie')?.textContent?.replace(/\s+/g, ' ');
      expect(datos).toContain('Series3');
      expect(datos).not.toContain('Repeticiones');
      const lista = el().querySelector('.pendientes')?.textContent?.replace(/\s+/g, ' ');
      expect(lista).toContain('3 series · descanso 90 s');
      expect(lista).not.toContain('3 series × 8');
      expect(lista).toContain('3 series × 12');
    });
  });

  it('si una descripción falla, el resto de la pantalla sigue funcionando', async () => {
    await montar();
    http.expectOne('/api/exercises/100').flush({}, { status: 500, statusText: 'Error' });
    http.expectOne('/api/exercises/101').flush(detalleEjercicio(101, 'Empuja con la cadera.'));
    await estabilizar();

    expect(el().querySelector('#t-ejercicio')?.textContent).toContain('Sentadilla');
    expect(el().textContent).not.toContain('no tiene descripción');
    expect(el().textContent).not.toContain('Cómo hacerlo');
  });

  it('no deja entrenar una rutina archivada', async () => {
    await montar({ ...rutina, active: false });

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
