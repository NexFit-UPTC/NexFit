import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FichaAlumnoComponent } from './ficha-alumno.component';

const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });

const ALUMNO = {
  memberId: 20, name: 'Laura Gómez', age: 25,
  emergencyContact: { fullName: 'Rosa Gómez', relationship: 'Madre', phone: '3101110188' },
  activeRoutines: 2, lastCheckIn: hoy
};

const RUTINAS = [
  { id: 7, name: 'Fuerza base', category: 'strength', exerciseCount: 4, active: true },
  { id: 8, name: 'Adaptación cardio', category: 'cardio', exerciseCount: 6, active: false }
];

describe('FichaAlumnoComponent', () => {
  let fixture: ComponentFixture<FichaAlumnoComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  function montar(id = '20') {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id }) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(FichaAlumnoComponent);
    fixture.detectChanges();
    return http.expectOne({ method: 'GET', url: '/api/my-students' });
  }

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function cargarTodo() {
    montar().flush([ALUMNO]);
    const ingresos = http.expectOne((r) => r.url === '/api/check-ins');
    expect(ingresos.request.params.get('memberId')).toBe('20');
    expect(ingresos.request.params.get('from')).toBe(`${hoy.slice(0, 8)}01`);
    ingresos.flush([{ id: 1, checkInAt: `${hoy}T12:00:00-05:00` }]);
    const rutinas = http.expectOne((r) => r.url === '/api/routines');
    expect(rutinas.request.params.get('clientMemberId')).toBe('20');
    rutinas.flush(RUTINAS);
    await estabilizar();
  }

  it('muestra los datos del alumno, su asistencia del mes y sus rutinas', async () => {
    await cargarTodo();
    expect(el().querySelector('h1')?.textContent).toContain('Laura Gómez');
    expect(el().textContent).toContain('25 años');
    expect(el().textContent).toContain('2 rutinas activas');
    expect(el().textContent).toContain('Rosa Gómez (Madre)');
    expect(el().querySelectorAll('.calendario li.hecho')).toHaveLength(1);
    expect(el().textContent).toContain('1 día');
    expect(el().querySelectorAll('.rutina')).toHaveLength(2);
    expect(el().textContent).toContain('Fuerza · 4 ejercicios');
    expect(el().textContent).toContain('Archivada');
    expect(el().querySelector('a.nf-boton')?.textContent).toContain('Crear rutina para Laura');
  });

  it('solo ofrece editar y archivar las rutinas activas', async () => {
    await cargarTodo();
    const filas = el().querySelectorAll('.rutina');
    expect(filas[0].querySelector('a[aria-label="Editar Fuerza base"]')?.getAttribute('href')).toBe('/rutinas/7/editar');
    expect(filas[1].querySelector('button')).toBeNull();
  });

  it('archiva una rutina tras confirmar y actualiza el conteo', async () => {
    await cargarTodo();
    el().querySelector<HTMLButtonElement>('button[aria-label="Archivar Fuerza base"]')!.click();
    await estabilizar();
    expect(el().querySelector('[role="alertdialog"]')?.textContent).toContain('solo lectura');
    el().querySelector<HTMLButtonElement>('[role="alertdialog"] .nf-boton')!.click();
    http.expectOne({ method: 'PATCH', url: '/api/routines/7/archive' }).flush({});
    await estabilizar();
    expect(el().querySelector('[role="alertdialog"]')).toBeNull();
    expect(el().querySelectorAll('.rutina')[0].textContent).toContain('Archivada');
    expect(el().textContent).toContain('1 rutina activa');
  });

  it('muestra el error del servidor si no se pudo archivar', async () => {
    await cargarTodo();
    el().querySelector<HTMLButtonElement>('button[aria-label="Archivar Fuerza base"]')!.click();
    await estabilizar();
    el().querySelector<HTMLButtonElement>('[role="alertdialog"] .nf-boton')!.click();
    http.expectOne('/api/routines/7/archive').flush({ message: 'La rutina ya estaba archivada' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('ya estaba archivada');
  });

  it('invita a crear la primera rutina cuando no hay ninguna', async () => {
    montar().flush([ALUMNO]);
    http.expectOne((r) => r.url === '/api/check-ins').flush([]);
    http.expectOne((r) => r.url === '/api/routines').flush([]);
    await estabilizar();
    expect(el().textContent).toContain('aún no tiene rutinas');
    expect(el().querySelectorAll('.calendario li.hecho')).toHaveLength(0);
  });

  it('avisa si el alumno no está entre los asignados', async () => {
    montar('99').flush([ALUMNO]);
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('No encontramos a este alumno');
    http.expectNone((r) => r.url === '/api/routines');
  });

  it('muestra el error de la consulta de alumnos', async () => {
    montar().flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    await estabilizar();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Sin permiso');
  });
});
