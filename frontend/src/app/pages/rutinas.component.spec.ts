import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionService } from '../core/session.service';
import { RutinasComponent } from './rutinas.component';

const alumna = {
  trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis Gómez',
  assignedAt: '2026-10-01T10:00:00Z', active: true
};
const resumen = {
  id: 1, trainerMemberId: 10, trainerName: 'Ana Ruiz', clientMemberId: 20, clientName: 'Luis Gómez',
  name: 'Fuerza A', category: 'strength', level: 'beginner', estimatedMinutes: 45, estimatedKcal: 300,
  createdAt: '2026-10-05T10:00:00Z', active: true, exerciseCount: 2
};
const archivada = { ...resumen, id: 2, name: 'Vieja', active: false, category: null, level: null };
const detalle = {
  ...resumen,
  exercises: [
    { id: 1, exerciseId: 100, exerciseName: 'Press banca', muscleGroup: 'Pecho', imageUrl: null, order: 1, series: 3,
      repetitions: 12, restSeconds: 60 },
    { id: 2, exerciseId: 101, exerciseName: 'Sentadilla', muscleGroup: 'Piernas', imageUrl: null, order: 2, series: 4,
      repetitions: 8, restSeconds: 90 }
  ]
};

describe('RutinasComponent', () => {
  let fixture: ComponentFixture<RutinasComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function montar(roles: string[], lista: object[] = [resumen, archivada]) {
    document.cookie = 'XSRF-TOKEN=abc; path=/';
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    TestBed.inject(SessionService).roles.set(roles);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RutinasComponent);
    fixture.detectChanges();
    if (roles.includes('trainer')) {
      http.expectOne((r) => r.url === '/api/trainer-assignments' && r.params.get('active') === 'true').flush([alumna]);
      http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush(lista);
    } else {
      http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush(lista);
    }
    await estabilizar();
  }

  afterEach(() => {
    http.verify();
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  const interno = () => fixture.componentInstance as unknown as { filtrar(c: string, v: unknown): void };
  const clic = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto)!.click();

  it('el Entrenador ve sus rutinas con alumno, categoría y acciones solo en las activas', async () => {
    await montar(['trainer']);
    const tarjetas = el().querySelectorAll('.nf-rutinas li');
    expect(tarjetas).toHaveLength(2);
    expect(tarjetas[0].textContent).toContain('Fuerza A');
    expect(tarjetas[0].textContent).toContain('Alumno: Luis Gómez');
    expect(tarjetas[0].textContent).toContain('Fuerza');
    expect(tarjetas[0].textContent).toContain('2 ejercicios');
    expect(tarjetas[0].textContent).toContain('45 min');
    expect(tarjetas[0].textContent).toContain('Editar');
    expect(tarjetas[0].querySelector('a[href="/rutinas/1/editar"]')).not.toBeNull();
    expect(el().querySelector('.nf-cabecera a')?.getAttribute('href')).toBe('/rutinas/nueva');
    expect(tarjetas[1].textContent).toContain('Archivada');
    expect(tarjetas[1].textContent).not.toContain('Editar');
    expect(tarjetas[1].textContent).not.toContain('Archivar');
  });

  it('el Cliente solo consulta: sin botón de nueva rutina ni edición, y ve también las archivadas', async () => {
    await montar(['client']);
    expect(el().querySelector('.nf-cabecera button')).toBeNull();
    expect(el().querySelector('.nf-cabecera a')).toBeNull();
    expect(el().querySelector('a[href$="/editar"]')).toBeNull();
    expect(el().textContent).toContain('Entrenador: Ana Ruiz');
    expect(el().textContent).toContain('Vieja');
    expect(el().textContent).not.toContain('Editar');
    expect(el().textContent).not.toContain('Archivar');
  });

  it('el Cliente empieza una rutina activa desde su tarjeta y no desde una archivada', async () => {
    await montar(['client']);
    const enlaces = Array.from(el().querySelectorAll<HTMLAnchorElement>('a.nf-boton')).map((a) => a.getAttribute('href'));
    expect(enlaces).toEqual(['/rutinas/1/entrenar']);
  });

  it('el Cliente cambia entre Activas, Archivadas y Todas y la categoría, y el servidor filtra', async () => {
    await montar(['client']);
    clic('Archivadas');
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'false').flush([archivada]);
    await estabilizar();
    expect(el().querySelector('button[aria-pressed="true"]')?.textContent?.trim()).toBe('Archivadas');
    clic('Cardio');
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'false' && r.params.get('category') === 'cardio').flush([]);
    await estabilizar();
    expect(el().querySelector('.nf-vacio')?.textContent).toContain('No tienes rutinas archivadas');
  });

  it('avisa cuando no hay rutinas', async () => {
    await montar(['client'], []);
    expect(el().querySelector('.nf-vacio')?.textContent).toContain('aún no te ha asignado');
  });

  it('muestra los ejercicios de una rutina al abrirla', async () => {
    await montar(['client']);
    clic('Ver ejercicios');
    http.expectOne({ method: 'GET', url: '/api/routines/1' }).flush(detalle);
    await estabilizar();
    const filas = el().querySelectorAll('.nf-ejercicios-rutina li');
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('Press banca');
    expect(filas[0].textContent).toContain('3 × 12 · descanso 60 s');
    expect(filas[0].querySelector('img')?.getAttribute('src')).toBe('/img/fotos/ejercicios/press-banca-plano-0.jpg');
    clic('Ocultar ejercicios');
    await estabilizar();
    expect(el().querySelectorAll('.nf-ejercicios-rutina li')).toHaveLength(0);
  });

  it('archiva solo tras confirmar', async () => {
    await montar(['trainer']);
    clic('Archivar');
    await estabilizar();
    expect(el().querySelector('[role="alertdialog"]')?.textContent).toContain('solo lectura');
    http.expectNone({ method: 'PATCH', url: '/api/routines/1/archive' });
    clic('Confirmar');
    http.expectOne({ method: 'PATCH', url: '/api/routines/1/archive' }).flush({ ...detalle, active: false });
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'true').flush([]);
    await estabilizar();
    expect(el().querySelector('.nf-vacio')).not.toBeNull();
  });

  it('cancelar el archivado no envía nada', async () => {
    await montar(['trainer']);
    clic('Archivar');
    await estabilizar();
    clic('Cancelar');
    await estabilizar();
    expect(el().querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('los filtros piden al servidor alumno, categoría y estado', async () => {
    await montar(['trainer']);
    interno().filtrar('estado', 'archivadas');
    http.expectOne((r) => r.url === '/api/routines' && r.params.get('active') === 'false').flush([archivada]);
    interno().filtrar('alumno', 20);
    http.expectOne((r) => r.params.get('clientMemberId') === '20' && r.params.get('active') === 'false').flush([]);
    interno().filtrar('categoria', 'cardio');
    http.expectOne((r) => r.params.get('category') === 'cardio' && r.params.get('clientMemberId') === '20').flush([]);
    interno().filtrar('estado', 'todas');
    http.expectOne((r) => r.url === '/api/routines' && !r.params.has('active')).flush([]);
  });
});
