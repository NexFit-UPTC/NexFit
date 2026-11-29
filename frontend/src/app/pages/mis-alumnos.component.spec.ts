import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MisAlumnosComponent } from './mis-alumnos.component';

const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const hace = (dias: number) => new Date(Date.parse(`${hoy}T12:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10);

const ALUMNOS = [
  {
    memberId: 20, name: 'Luis Gómez', age: 34,
    emergencyContact: { fullName: 'Marta Gómez', relationship: 'Madre', phone: '3001112233' },
    activeRoutines: 2, lastCheckIn: '2026-11-01'
  },
  { memberId: 21, name: 'Eva Soto', age: null, emergencyContact: null, activeRoutines: 0, lastCheckIn: null },
  { memberId: 22, name: 'Ana Ruiz', age: 28, emergencyContact: null, activeRoutines: 1, lastCheckIn: hace(1) }
];

describe('MisAlumnosComponent', () => {
  let fixture: ComponentFixture<MisAlumnosComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  function montar() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MisAlumnosComponent);
    fixture.detectChanges();
    return {
      alumnos: http.expectOne({ method: 'GET', url: '/api/my-students' }),
      clases: http.expectOne((r) => r.method === 'GET' && r.url === '/api/classes')
    };
  }

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const tarjetas = () => el().querySelectorAll('tbody tr');
  const filtro = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.filtros button')).find((b) => b.textContent?.includes(texto))!;

  it('muestra cada alumno con edad, rutinas y última entrada (mockup 13)', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush(ALUMNOS);
    clases.flush({ content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    await estabilizar();
    expect(tarjetas()).toHaveLength(3);
    expect(tarjetas()[0].textContent).toContain('34 años');
    expect(tarjetas()[0].textContent).toContain('2 activas');
    expect(tarjetas()[0].textContent).toMatch(/Hace [0-9]+ días/);
    expect(tarjetas()[0].querySelector('a')?.getAttribute('href')).toBe('/mis-alumnos/20');
    expect(tarjetas()[1].textContent).toContain('Edad no registrada');
    expect(tarjetas()[1].textContent).toContain('Sin entradas');
    expect(tarjetas()[1].textContent).toContain('Sin rutina');
    expect(tarjetas()[2].textContent).toContain('Ayer');
    // Solo quien no tiene rutina activa ofrece «Crear rutina», ya dirigida a ese alumno.
    expect(tarjetas()[0].textContent).not.toContain('Crear rutina');
    expect(tarjetas()[1].querySelector('a[aria-label="Crear rutina para Eva Soto"]')?.getAttribute('href')).toBe('/rutinas/nueva?alumno=21');
  });

  it('calcula los conteos y filtra en el front', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush(ALUMNOS);
    clases.flush({ content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    await estabilizar();
    expect(filtro('Todos').textContent).toContain('3');
    expect(filtro('Con rutina activa').textContent).toContain('2');
    expect(filtro('Sin rutina activa').textContent).toContain('1');
    expect(filtro('Sin entrada hace +7 días').textContent).toContain('2'); // Luis (2026-11-01) y Eva (nunca)
    expect(filtro('Sin entrada hace +7 días').getAttribute('aria-label')).toBe('Sin entrada hace más de 7 días: 2');
    expect(filtro('Entraron hoy').textContent).toContain('0');

    filtro('Sin rutina activa').click();
    await estabilizar();
    expect(tarjetas()).toHaveLength(1);
    expect(tarjetas()[0].textContent).toContain('Eva Soto');
    expect(filtro('Sin rutina activa').getAttribute('aria-pressed')).toBe('true');
  });

  it('NEX-159: muestra los indicadores, la fecha y aclara que cada rutina es para un alumno', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush(ALUMNOS);
    clases.flush({ content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    await estabilizar();
    const indicadores = Array.from(el().querySelectorAll('.nf-indicador')).map((i) =>
      Array.from(i.querySelectorAll('span')).map((s) => s.textContent?.trim()).join(' ')
    );
    expect(indicadores[0]).toContain('3 Alumnos activos · asignados a ti');
    expect(indicadores[2]).toContain('1 Sin rutina activa');
    expect(el().querySelector('.crear')?.textContent).toContain('Cada rutina es para un alumno');
  });

  it('busca por nombre y avisa cuando nada coincide', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush(ALUMNOS);
    clases.flush({ content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    await estabilizar();
    const entrada = el().querySelector<HTMLInputElement>('#buscar-alumno')!;
    entrada.value = 'ana';
    entrada.dispatchEvent(new Event('input'));
    await estabilizar();
    expect(tarjetas()).toHaveLength(1);
    expect(tarjetas()[0].textContent).toContain('Ana Ruiz');
    entrada.value = 'zzz';
    entrada.dispatchEvent(new Event('input'));
    await estabilizar();
    expect(el().querySelector('.nf-vacio')?.textContent).toContain('Ningún alumno coincide');
  });

  it('lista las clases de hoy del gimnasio con sus reservas', async () => {
    const { alumnos, clases } = montar();
    expect(clases.request.params.get('status')).toBe('scheduled');
    expect(clases.request.params.get('from')).toBe(`${hoy}T00:00:00-05:00`);
    alumnos.flush([]);
    clases.flush({
      content: [
        { id: 2, name: 'Fuerza guiada', branchName: 'Sede Norte', startsAt: `${hoy}T19:00:00-05:00`, confirmedBookings: 9, capacity: 12 },
        { id: 1, name: 'Movilidad', branchName: 'Sede Centro', startsAt: `${hoy}T12:30:00-05:00`, confirmedBookings: 6, capacity: 12 }
      ],
      page: 0, size: 50, totalElements: 2, totalPages: 1
    });
    await estabilizar();
    const filas = el().querySelectorAll('.clases li');
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('12:30');
    expect(filas[0].textContent).toContain('Movilidad');
    expect(filas[1].textContent).toContain('9/12 reservas');
  });

  it('invita a pedir la asignación cuando no hay alumnos', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush([]);
    clases.flush({ content: [], page: 0, size: 50, totalElements: 0, totalPages: 0 });
    await estabilizar();
    expect(el().querySelector('.nf-vacio')?.textContent).toContain('Aún no tienes alumnos');
    expect(el().querySelector('aside')?.textContent).toContain('Hoy no hay clases programadas');
  });

  it('muestra el error de cada consulta junto a su bloque', async () => {
    const { alumnos, clases } = montar();
    alumnos.flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    clases.flush({ message: 'Clases no disponibles' }, { status: 500, statusText: 'Server Error' });
    await estabilizar();
    const alertas = Array.from(el().querySelectorAll('[role="alert"]')).map((a) => a.textContent);
    expect(alertas.some((t) => t?.includes('Sin permiso'))).toBe(true);
    expect(el().querySelector('aside [role="alert"]')).not.toBeNull();
  });
});
