import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ClasesReservasComponent } from './clases-reservas.component';

const manana = new Date(Date.now() + 86_400_000).toISOString();

const clase = (id: number, name: string, freeSlots: number, sede = 'Centro') => ({
  id, name, description: null, branchId: 1, branchName: sede, trainerMemberId: 9, trainerName: 'Andrea Molina',
  startsAt: manana, durationMinutes: 45, capacity: 12, status: 'scheduled', confirmedBookings: 12 - freeSlots, freeSlots
});
const pagina = (content: object[]) => ({ content, page: 0, size: 50, totalElements: content.length, totalPages: 1 });
const reserva = (id: number, classId: number, className: string) => ({
  id, classId, className, classStartsAt: '2099-01-01T13:00:00Z', branchName: 'Centro', memberId: 20, memberName: 'Laura',
  status: 'confirmed', bookedAt: '2026-11-01T00:00:00Z', cancelledAt: null
});
const sede = (id: number, name: string) => ({ id, name, active: true, city: 'Duitama' });

describe('ClasesReservasComponent', () => {
  let fixture: ComponentFixture<ClasesReservasComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.trim() === texto)!;
  const estabilizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const pidenClases = (r: { url: string; params: { get(k: string): string | null } }) => r.url === '/api/classes';

  async function montar(clases: object[] = [clase(1, 'Spinning', 5), clase(2, 'Yoga', 0)], reservas: object[] = []) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClasesReservasComponent);
    fixture.detectChanges();
    http.expectOne('/api/branches').flush([sede(1, 'Centro'), sede(2, 'Norte')]);
    http.expectOne((r) => r.url === '/api/bookings' && r.params.get('status') === 'confirmed').flush(reservas);
    http.expectOne(pidenClases).flush(pagina(clases));
    await estabilizar();
  }

  afterEach(() => http.verify());

  it('pide las clases del día de hoy en la zona del gimnasio y las lista con sede, entrenador y cupos', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClasesReservasComponent);
    fixture.detectChanges();
    http.expectOne('/api/branches').flush([]);
    http.expectOne((r) => r.url === '/api/bookings').flush([]);
    const req = http.expectOne(pidenClases);
    expect(req.request.params.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00-05:00$/);
    expect(req.request.params.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00-05:00$/);
    req.flush(pagina([clase(1, 'Spinning', 5)]));
    await estabilizar();

    expect(el().querySelector('.clase')?.textContent).toContain('Spinning');
    expect(el().querySelector('.clase')?.textContent).toContain('Andrea Molina');
    expect(el().querySelector('.clase')?.textContent).toContain('5 cupos libres');
  });

  it('muestra siete días y la semana, y cambiar de día vuelve a pedir las clases', async () => {
    await montar();

    expect(el().querySelectorAll('.dias button')).toHaveLength(7);
    expect(el().querySelector('.nf-fecha')?.textContent).toContain('Semana del');
    const otro = Array.from(el().querySelectorAll<HTMLButtonElement>('.dias button')).find((b) => b.getAttribute('aria-pressed') === 'false')!;
    otro.click();
    http.expectOne(pidenClases).flush(pagina([]));
    await estabilizar();

    expect(el().querySelector('.nf-vacio')?.textContent).toContain('No hay clases para reservar este día');
    expect(otro.getAttribute('aria-pressed')).toBe('true');
  });

  it('filtrar por sede lo pide al servidor con branchId', async () => {
    await montar();

    const sedes = el().querySelector<HTMLSelectElement>('select[name="sede"]')!;
    sedes.value = sedes.options[2].value;
    sedes.dispatchEvent(new Event('change'));
    const req = http.expectOne(pidenClases);
    expect(req.request.params.get('branchId')).toBe('2');
    req.flush(pagina([]));
    await estabilizar();
  });

  it('una clase llena tiene el botón deshabilitado y dice «Clase llena»', async () => {
    await montar();

    expect(boton('Clase llena').disabled).toBe(true);
    expect(boton('Reservar').disabled).toBe(false);
  });

  it('reservar envía POST /bookings y refresca reservas y cupos', async () => {
    await montar();

    boton('Reservar').click();
    const post = http.expectOne({ method: 'POST', url: '/api/bookings' });
    expect(post.request.body).toEqual({ classId: 1 });
    post.flush(reserva(7, 1, 'Spinning'));
    http.expectOne((r) => r.url === '/api/bookings' && r.method === 'GET').flush([reserva(7, 1, 'Spinning')]);
    http.expectOne(pidenClases).flush(pagina([clase(1, 'Spinning', 4), clase(2, 'Yoga', 0)]));
    await estabilizar();

    expect(boton('Cancelar reserva')).toBeTruthy();
    expect(el().textContent).toContain('1 próxima');
  });

  it('cancelar envía PATCH /bookings/{id}/cancel', async () => {
    await montar([clase(1, 'Spinning', 4)], [reserva(7, 1, 'Spinning')]);

    boton('Cancelar reserva').click();
    http.expectOne({ method: 'PATCH', url: '/api/bookings/7/cancel' }).flush({ ...reserva(7, 1, 'Spinning'), status: 'cancelled' });
    http.expectOne((r) => r.url === '/api/bookings' && r.method === 'GET').flush([]);
    http.expectOne(pidenClases).flush(pagina([clase(1, 'Spinning', 5)]));
    await estabilizar();

    expect(boton('Reservar')).toBeTruthy();
    expect(el().textContent).toContain('Aún no tienes reservas');
  });

  it('muestra el mensaje del servidor si no se puede reservar', async () => {
    await montar();

    boton('Reservar').click();
    http.expectOne({ method: 'POST', url: '/api/bookings' }).flush({ message: 'Tu membresía no está vigente.' }, { status: 409, statusText: 'Conflict' });
    http.expectOne(pidenClases).flush(pagina([clase(1, 'Spinning', 5)]));
    await estabilizar();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Tu membresía no está vigente.');
  });

  it('avisa si no se pueden cargar las clases', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ClasesReservasComponent);
    fixture.detectChanges();
    http.expectOne('/api/branches').flush([]);
    http.expectOne((r) => r.url === '/api/bookings').flush([]);
    http.expectOne(pidenClases).flush({}, { status: 500, statusText: 'Error' });
    await estabilizar();

    expect(el().textContent).toContain('No pudimos cargar las clases');
  });
});
