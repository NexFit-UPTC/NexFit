import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RecepcionComponent } from './recepcion.component';

const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const SEDE = { id: 1, name: 'Sede Centro', active: true };
const LAURA = {
  memberId: 20, documentType: 'CC', documentNumber: '1052398112', firstName: 'Laura', lastName: 'Gómez',
  active: true, membershipStatus: 'active', membershipEndDate: '2099-12-15'
};
const VIGENTE = { id: 5, memberId: 20, planName: 'Mensual', startDate: '2099-11-15', endDate: '2099-12-15', effectiveStatus: 'current' };
const ABIERTA = {
  id: 1, memberId: 20, memberName: 'Laura Gómez', branchId: 1, branchName: 'Sede Centro',
  checkInAt: `${hoy}T22:42:00Z`, checkOutAt: null, registeredByName: 'Natalia R.'
};
const CERRADA = { ...ABIERTA, id: 2, memberName: 'David Ruiz', checkOutAt: `${hoy}T23:05:00Z`, registeredByName: null };

describe('RecepcionComponent', () => {
  let fixture: ComponentFixture<RecepcionComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function estabilizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** Atiende las cargas iniciales: sedes, abiertas y entradas de hoy. */
  async function montar(sedes: object[] = [SEDE], abiertas: object[] = [ABIERTA], deHoy: object[] = [ABIERTA, CERRADA]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecepcionComponent);
    fixture.detectChanges();
    http.expectOne('/api/branches').flush(sedes);
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('open') === 'true').flush(abiertas);
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('from') === hoy && r.params.get('to') === hoy).flush(deHoy);
    await estabilizar();
  }

  async function buscar(texto: string, respuesta: object[], sinFiltro?: object[]) {
    const entrada = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    entrada.value = texto;
    entrada.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 320)); // espera el debounce de la búsqueda
    const req = http.expectOne((r) => r.url === '/api/clients');
    expect(req.request.params.get('q')).toBe(texto);
    expect(req.request.params.get('active')).toBe('true');
    req.flush({ content: respuesta, page: 0, size: 5, totalElements: respuesta.length, totalPages: 1 });
    if (sinFiltro) {
      // Sin activos se consulta de nuevo sin el filtro para distinguir «no existe» de «afiliación inactiva».
      const otra = http.expectOne((r) => r.url === '/api/clients' && r.params.get('active') === null);
      otra.flush({ content: sinFiltro, page: 0, size: 1, totalElements: sinFiltro.length, totalPages: 1 });
    }
    await estabilizar();
  }

  const elegirLaura = async (membresias: object[] = [VIGENTE]) => {
    await buscar('1052398112', [LAURA]);
    el().querySelector<HTMLButtonElement>('.resultados button')!.click();
    http.expectOne((r) => r.url === '/api/memberships' && r.params.get('memberId') === '20').flush(membresias);
    await estabilizar();
  };

  afterEach(() => http.verify());

  it('muestra cuántas personas hay dentro, quién registró cada entrada y la salida de quien ya salió', async () => {
    await montar();
    expect(el().querySelector('.dentro .numero')?.textContent).toBe('1');
    const filas = el().querySelectorAll('#entradas-recientes ~ ul li, section[aria-labelledby="entradas-recientes"] li');
    expect(filas).toHaveLength(2);
    expect(filas[0].textContent).toContain('Registró: Natalia R.');
    expect(filas[0].textContent).toContain('Registrar salida');
    expect(filas[1].textContent).toContain('Registró: la propia persona');
    expect(filas[1].textContent).toContain('Salió');
  });

  it('enlaza al historial de entradas con filtro por fechas', async () => {
    await montar();
    const enlace = Array.from(el().querySelectorAll('a')).find((a) => a.textContent?.includes('Ver historial'));
    expect(enlace?.getAttribute('href')).toBe('/asistencia?historial=1');
  });

  it('despliega quién está dentro', async () => {
    await montar();
    expect(el().querySelector('ul[aria-label="Personas dentro"]')).toBeNull();
    Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes('Ver quién está'))!.click();
    await estabilizar();
    expect(el().querySelector('ul[aria-label="Personas dentro"]')?.textContent).toContain('Laura Gómez');
  });

  it('busca por documento, muestra la membresía vigente y registra la entrada con sede y cliente', async () => {
    await montar();
    await elegirLaura();
    expect(el().textContent).toContain('CC 1052398112');
    expect(el().textContent).toContain('Mensual');
    expect(el().textContent).toContain('Membresía activa');
    Array.from(el().querySelectorAll<HTMLButtonElement>('.ficha .nf-boton')).find((b) => b.textContent?.includes('Registrar entrada'))!.click();
    const req = http.expectOne({ method: 'POST', url: '/api/check-ins' });
    expect(req.request.body).toEqual({ branchId: 1, memberId: 20 });
    req.flush({ ...ABIERTA, id: 9 });
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('open') === 'true').flush([ABIERTA]);
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('from') === hoy).flush([ABIERTA]);
    await estabilizar();
    expect(el().querySelector('.confirmacion')?.textContent).toContain('Entrada registrada');
    expect(el().querySelector('.confirmacion')?.textContent).toContain('Sede Centro');
  });

  it('H09: con la membresía vencida avisa antes, desactiva «Registrar entrada» y enlaza a Renovar', async () => {
    await montar();
    await elegirLaura([{ ...VIGENTE, effectiveStatus: 'expired', endDate: '2020-01-01' }]);
    expect(el().textContent).toContain('Membresía vencida');
    const alerta = el().querySelector('.ficha .nf-alerta')!;
    expect(alerta.textContent).toContain('no está vigente');
    expect(alerta.querySelector('a')?.getAttribute('href')).toBe('/clientes');
    expect(el().querySelector<HTMLButtonElement>('.ficha .nf-boton')!.disabled).toBe(true);
  });

  it('H06: Enter elige la coincidencia exacta aunque haya varias («C1» no se confunde con C10)', async () => {
    await montar();
    const c1 = { ...LAURA, memberId: 31, documentNumber: 'C1', firstName: 'Uno', lastName: 'Exacto' };
    const c10 = { ...LAURA, memberId: 32, documentNumber: 'C10', firstName: 'Diez', lastName: 'Otro' };
    await buscar('C1', [c10, c1]);
    expect(el().querySelector('.resultados li strong')?.textContent).toContain('Uno Exacto');
    const entrada = el().querySelector<HTMLInputElement>('input[type="search"]')!;
    entrada.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    http.expectOne((r) => r.url === '/api/memberships' && r.params.get('memberId') === '31').flush([VIGENTE]);
    await estabilizar();
    expect(el().querySelector('.ficha')?.textContent).toContain('Uno Exacto');
  });

  it('H01: la tarjeta «Afiliar cliente» abre directamente el panel de afiliación', async () => {
    await montar();
    const tarjeta = Array.from(el().querySelectorAll('.acciones-rapidas a')).find((a) => a.textContent?.includes('Afiliar cliente'))!;
    expect(tarjeta.getAttribute('href')).toBe('/clientes?afiliar=1');
  });

  it('avisa si el cliente no tiene ninguna membresía', async () => {
    await montar();
    await elegirLaura([]);
    expect(el().querySelector('.ficha .nf-alerta')?.textContent).toContain('no tiene membresía');
  });

  it('NEX-159: sin ningún cliente con ese dato dice que no existe en este gimnasio', async () => {
    await montar();
    await buscar('999', [], []);
    expect(el().querySelector('.nf-vacio')?.textContent).toContain('No existe un cliente con ese documento o nombre en este gimnasio');
  });

  it('NEX-159: si existe pero con la afiliación inactiva lo dice, sin inventar otro gimnasio', async () => {
    await montar();
    await buscar('888', [], [{ ...LAURA, active: false }]);
    const texto = el().querySelector('.nf-vacio')?.textContent ?? '';
    expect(texto).toContain('afiliación a este gimnasio está inactiva');
    expect(texto).not.toContain('otro gimnasio');
  });

  it('registra la salida de una entrada abierta y recarga', async () => {
    await montar();
    el().querySelector<HTMLButtonElement>('button[aria-label="Registrar salida de Laura Gómez"]')!.click();
    http.expectOne({ method: 'PATCH', url: '/api/check-ins/1/check-out' }).flush({ ...ABIERTA, checkOutAt: `${hoy}T23:30:00Z` });
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('open') === 'true').flush([]);
    http.expectOne((r) => r.url === '/api/check-ins' && r.params.get('from') === hoy).flush([CERRADA]);
    await estabilizar();
    expect(el().querySelector('.dentro .numero')?.textContent).toBe('0');
  });

  it('muestra el error si no se pudo registrar la salida', async () => {
    await montar();
    el().querySelector<HTMLButtonElement>('button[aria-label="Registrar salida de Laura Gómez"]')!.click();
    http.expectOne('/api/check-ins/1/check-out').flush({ message: 'La entrada ya estaba cerrada' }, { status: 409, statusText: 'Conflict' });
    await estabilizar();
    expect(el().textContent).toContain('La entrada ya estaba cerrada');
  });

  it('con varias sedes pide elegir la sede y cuenta por sede', async () => {
    await montar([SEDE, { id: 2, name: 'Sede Norte', active: true }, { id: 3, name: 'Vieja', active: false }]);
    const opciones = Array.from(el().querySelectorAll('select[name="sede"] option')).map((o) => o.textContent?.trim());
    expect(opciones).toEqual(['Sede Centro', 'Sede Norte']);
    expect(el().textContent).toContain('Sede Centro: 1');
  });

  it('muestra el error si fallan las consultas de entradas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RecepcionComponent);
    fixture.detectChanges();
    http.expectOne('/api/branches').flush([SEDE]);
    http.expectOne((r) => r.params.get('open') === 'true').flush({ message: 'Sin permiso' }, { status: 403, statusText: 'Forbidden' });
    http.expectOne((r) => r.params.get('from') === hoy).flush({ message: 'No disponible' }, { status: 500, statusText: 'Error' });
    await estabilizar();
    const alertas = Array.from(el().querySelectorAll('[role="alert"]')).map((a) => a.textContent);
    expect(alertas.some((t) => t?.includes('Sin permiso'))).toBe(true);
    expect(alertas.some((t) => t?.includes('No disponible'))).toBe(true);
  });
});
