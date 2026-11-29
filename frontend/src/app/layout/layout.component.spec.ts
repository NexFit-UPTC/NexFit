import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionService } from '../core/session.service';
import { LayoutComponent, menuParaRoles, menuSinGimnasio } from './layout.component';

const titulos = (roles: string[]) => menuParaRoles(roles).flatMap((g) => g.opciones.map((o) => o.titulo));
const rutas = (roles: string[]) => menuParaRoles(roles).flatMap((g) => g.opciones.map((o) => o.ruta));

describe('menuParaRoles (menú lateral por rol)', () => {
  it('el Cliente ve Inicio, Rutinas, Clases y reservas, Mi progreso, Explorar y Mi perfil, sin código de ingreso', () => {
    expect(titulos(['client'])).toEqual(['Inicio', 'Rutinas', 'Clases y reservas', 'Mi progreso', 'Explorar', 'Mi perfil']);
    expect(rutas(['client'])).toEqual(['/inicio', '/rutinas', '/clases-reservas', '/progreso', '/ejercicios', '/mi-perfil']);
  });

  it('el Entrenador ve Mis alumnos, Rutinas, Mis clases, Ejercicios y Mi perfil', () => {
    expect(titulos(['trainer'])).toEqual(['Mis alumnos', 'Rutinas', 'Mis clases', 'Ejercicios', 'Mi perfil']);
  });

  it('Recepción ve Recepción, Clientes, Membresías y pagos, Clases y reservas, Equipos y Mi perfil', () => {
    expect(titulos(['staff'])).toEqual(['Recepción', 'Clientes', 'Membresías y pagos', 'Clases y reservas', 'Equipos', 'Mi perfil']);
  });

  it('NEX-159: todos los roles tienen «Mi perfil», siempre en el último lugar y en su propio grupo sin rótulo', () => {
    for (const rol of ['master', 'admin', 'staff', 'trainer', 'client']) {
      const grupos = menuParaRoles([rol]);
      const ultimo = grupos[grupos.length - 1];
      expect(ultimo.esCuenta).toBe(true);
      expect(ultimo.opciones.map((o) => o.titulo)).toEqual(['Mi perfil']);
      expect(ultimo.opciones[0].ruta).toBe('/mi-perfil');
      expect(rutas([rol]).filter((r) => r === '/mi-perfil')).toHaveLength(1);
    }
  });

  it('Recepción abre su pantalla propia y la lista de Clientes; el Entrenador no cambia de rutas (NEX-152)', () => {
    expect(rutas(['staff']).slice(0, 2)).toEqual(['/recepcion', '/clientes']);
    expect(rutas(['staff'])).not.toContain('/asistencia');
    expect(rutas(['trainer'])).toEqual(['/mis-alumnos', '/rutinas', '/clases', '/ejercicios', '/mi-perfil']);
  });

  it('el Administrador ve su panel y un grupo Configuración con Auditoría y Apariencia', () => {
    const grupos = menuParaRoles(['admin']);
    expect(grupos[0].opciones.map((o) => o.titulo)).toEqual([
      'Panel', 'Personal y roles', 'Clases y horarios', 'Equipos', 'Membresías y pagos', 'Planes y sedes'
    ]);
    expect(grupos[1].titulo).toBe('Configuración');
    expect(grupos[1].opciones.map((o) => o.titulo)).toEqual(['Auditoría', 'Apariencia']);
    expect(grupos[2].esCuenta).toBe(true);
  });

  it('el Administrador no tiene «Clientes» en el menú: /clientes es solo de Recepción (NEX-153)', () => {
    expect(titulos(['admin'])).not.toContain('Clientes');
    expect(rutas(['admin'])).not.toContain('/clientes');
  });

  it('el Administrador abre «Membresías y pagos» y «Planes y sedes» en una sola ruta cada una (NEX-153)', () => {
    expect(rutas(['admin'])).toEqual([
      '/panel', '/personal', '/clases', '/equipos', '/membresias', '/planes', '/auditoria', '/apariencia', '/mi-perfil'
    ]);
    expect(rutas(['admin'])).not.toContain('/sedes');
    expect(rutas(['admin'])).not.toContain('/pagos');
  });

  it('el menú de Recepción y el del Master no cambian con la pantalla del Administrador (NEX-153)', () => {
    expect(rutas(['staff'])).toEqual(['/recepcion', '/clientes', '/membresias', '/clases', '/equipos', '/mi-perfil']);
    expect(rutas(['master'])).toEqual(['/panel', '/establecimientos', '/eps', '/auditoria', '/mi-perfil']);
  });

  it('un Administrador que también es Recepción ve cada ruta una sola vez (NEX-153)', () => {
    const todas = rutas(['admin', 'staff']);
    expect(new Set(todas).size).toBe(todas.length);
    expect(todas).toContain('/recepcion');
    expect(todas).toContain('/membresias');
  });

  it('el Master ve Plataforma, Gimnasios, Catálogo de EPS y Auditoría', () => {
    expect(titulos(['master'])).toEqual(['Plataforma', 'Gimnasios', 'Catálogo de EPS', 'Auditoría', 'Mi perfil']);
  });

  it('con varios roles hay un grupo por rol y ninguna ruta se repite', () => {
    const grupos = menuParaRoles(['staff', 'trainer']);
    expect(grupos.map((g) => g.titulo)).toEqual(['Recepción', 'Entrenador', 'Cuenta']);
    const todas = rutas(['staff', 'trainer']);
    expect(new Set(todas).size).toBe(todas.length);
    // /clases la aporta Recepción; el Entrenador no la repite.
    expect(todas.filter((r) => r === '/clases')).toHaveLength(1);
    expect(grupos[1].opciones.map((o) => o.titulo)).toEqual(['Mis alumnos', 'Rutinas', 'Ejercicios']);
  });

  it('cada opción apunta a una ruta única dentro de su grupo y ningún rol ve opciones de otro', () => {
    expect(titulos(['client'])).not.toContain('Equipos');
    expect(titulos(['staff'])).not.toContain('Planes y sedes');
    expect(titulos(['trainer'])).not.toContain('Clientes');
  });

  it('sin roles el menú queda vacío', () => {
    expect(menuParaRoles([])).toEqual([]);
  });

  it('el Cliente sin gimnasio solo ve Inicio y Mi perfil (NEX-155)', () => {
    const grupos = menuSinGimnasio();
    expect(grupos).toHaveLength(1);
    expect(grupos[0].opciones).toEqual([
      { ruta: '/afiliacion', titulo: 'Inicio' },
      { ruta: '/afiliacion/perfil', titulo: 'Mi perfil' }
    ]);
  });
});

@Component({ template: '' })
class VacioComponent {}

describe('LayoutComponent', () => {
  let fixture: ComponentFixture<LayoutComponent>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;

  async function montar(roles: string[], sedes: object[] = []) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'inicio', component: VacioComponent }, { path: 'rutinas', component: VacioComponent }])
      ]
    });
    const sesion = TestBed.inject(SessionService);
    sesion.usuario.set({ firstName: 'Laura', lastName: 'Gómez', email: 'l@x.co' });
    sesion.establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    sesion.roles.set(roles);
    sesion.estado.set('activa');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    http.expectOne('/api/auth/establishments').flush([]);
    http.expectOne('/api/branches').flush(sedes);
    // Contadores vivos (N4): solo para Administrador y Recepción, con sesión activa.
    if (roles.includes('admin') || roles.includes('staff')) {
      http.expectOne('/api/equipment').flush([]);
      http.expectOne((req) => req.url === '/api/memberships' && req.params.get('expiringInDays') === '7').flush([]);
    }
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('muestra el menú del Cliente, el rol, el gimnasio y el pie con avatar, nombre y rol', async () => {
    await montar(['client']);

    const enlaces = Array.from(el().querySelectorAll('nav[aria-label="Secciones"] a')).map((a) => a.textContent?.trim());
    expect(enlaces).toEqual(['Inicio', 'Rutinas', 'Clases y reservas', 'Mi progreso', 'Explorar', 'Mi perfil']);
    expect(el().querySelector('.rol')?.textContent).toContain('Cliente');
    expect(el().querySelector('.gimnasio')?.textContent).toContain('Iron Valle');
    const perfil = el().querySelector<HTMLAnchorElement>('a.perfil-enlace');
    expect(perfil?.getAttribute('href')).toBe('/mi-perfil');
    expect(perfil?.textContent).toContain('LG');
    expect(perfil?.textContent).toContain('Laura Gómez');
    expect(perfil?.textContent).toContain('Cliente');
  });

  it('con un solo rol no pone rótulos de grupo; con dos, sí', async () => {
    await montar(['client']);
    expect(el().querySelectorAll('.grupo-titulo')).toHaveLength(0);
  });

  it('con Staff y Entrenador rotula cada grupo y une los roles en el encabezado', async () => {
    await montar(['staff', 'trainer']);

    expect(Array.from(el().querySelectorAll('.grupo-titulo')).map((t) => t.textContent)).toEqual(['Recepción', 'Entrenador']);
    expect(el().querySelector('.rol')?.textContent).toContain('Recepción · Entrenador');
  });

  it('muestra la sede solo cuando el gimnasio tiene una única sede activa', async () => {
    await montar(['client'], [{ id: 1, name: 'Sede Centro', city: 'Duitama', active: true }]);
    expect(el().querySelector('.sede')?.textContent).toContain('Sede Centro · Duitama');
  });

  it('no muestra sede si hay varias activas', async () => {
    await montar(['client'], [
      { id: 1, name: 'Centro', city: 'Duitama', active: true },
      { id: 2, name: 'Norte', city: 'Duitama', active: true }
    ]);
    expect(el().querySelector('.sede')).toBeNull();
  });

  it('NEX-159: el botón del logo contrae el menú a íconos, es accesible y recuerda el estado', async () => {
    localStorage.removeItem('nexfit.menu-contraido');
    await montar(['client']);
    const boton = el().querySelector<HTMLButtonElement>('button.alternar')!;
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(boton.getAttribute('aria-label')).toBe('Contraer menú lateral');
    expect(el().classList.contains('contraido')).toBe(false);

    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(boton.getAttribute('aria-label')).toBe('Expandir menú lateral');
    expect(el().classList.contains('contraido')).toBe(true);
    expect(localStorage.getItem('nexfit.menu-contraido')).toBe('1');
    // Cada enlace conserva su nombre accesible y su ícono.
    expect(el().querySelectorAll('nav[aria-label="Secciones"] a svg.icono')).toHaveLength(6);
    expect(el().querySelector('nav a')?.getAttribute('title')).toBe('Inicio');

    boton.click();
    fixture.detectChanges();
    expect(localStorage.getItem('nexfit.menu-contraido')).toBe('0');
    localStorage.removeItem('nexfit.menu-contraido');
  });

  it('NEX-159: el estado contraído guardado se restaura al abrir', async () => {
    localStorage.setItem('nexfit.menu-contraido', '1');
    await montar(['client']);
    expect(el().classList.contains('contraido')).toBe(true);
    expect(el().querySelector('button.alternar')?.getAttribute('aria-expanded')).toBe('false');
    localStorage.removeItem('nexfit.menu-contraido');
  });

  it('sin gimnasio activo muestra el menú del Cliente sin afiliación y solo «Cerrar sesión» de más (NEX-155)', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const sesion = TestBed.inject(SessionService);
    sesion.estado.set('sin-establecimiento');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const enlaces = Array.from(el().querySelectorAll('nav a')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(enlaces).toEqual([['Inicio', '/afiliacion'], ['Mi perfil', '/afiliacion/perfil']]);
    expect(el().querySelector('.rol')?.textContent).toContain('Cliente · sin gimnasio');
    expect(el().querySelector('.salir')?.textContent).toContain('Cerrar sesión');
    // No consulta establecimientos ni sedes: el API las rechaza sin gimnasio activo (http.verify).
  });

  it('marca con aria-current="page" solo la opción activa', async () => {
    await montar(['client']);
    await TestBed.inject(Router).navigateByUrl('/rutinas');
    fixture.detectChanges();

    const actuales = Array.from(el().querySelectorAll('nav[aria-label="Secciones"] a[aria-current="page"]')).map((a) => a.textContent?.trim());
    expect(actuales).toEqual(['Rutinas']);
  });

  it('muestra los contadores vivos en Equipos y Membresías (N4)', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'inicio', component: VacioComponent }, { path: 'rutinas', component: VacioComponent }])
      ]
    });
    const sesion = TestBed.inject(SessionService);
    sesion.usuario.set({ firstName: 'Laura', lastName: 'Gómez', email: 'l@x.co' });
    sesion.establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    sesion.roles.set(['staff']);
    sesion.estado.set('activa');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    http.expectOne('/api/auth/establishments').flush([]);
    http.expectOne('/api/branches').flush([]);
    http.expectOne('/api/equipment').flush([
      { id: 1, branchId: 1, branchName: 'Centro', name: 'Prensa', category: 'Fuerza', status: 'out_of_service', acquisitionDate: null, imageUrl: null },
      { id: 2, branchId: 1, branchName: 'Centro', name: 'Banca', category: 'Fuerza', status: 'available', acquisitionDate: null, imageUrl: null }
    ]);
    http.expectOne((req) => req.url === '/api/memberships').flush([{}, {}]);
    await fixture.whenStable();
    fixture.detectChanges();

    const enlaces = Array.from(el().querySelectorAll('nav[aria-label="Secciones"] a'));
    const equipos = enlaces.find((a) => a.textContent?.includes('Equipos'));
    const membresias = enlaces.find((a) => a.textContent?.includes('Membresías'));
    expect(equipos?.querySelector('.contador')?.textContent).toBe('1');
    expect(membresias?.querySelector('.contador')?.textContent).toBe('2');
  });

  it('el selector de establecimiento es un botón con menú (N2) y marca el activo', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'inicio', component: VacioComponent }, { path: 'rutinas', component: VacioComponent }])
      ]
    });
    const sesion = TestBed.inject(SessionService);
    sesion.usuario.set({ firstName: 'Laura', lastName: 'Gómez', email: 'l@x.co' });
    sesion.establecimiento.set({ organizationId: 1, name: 'Iron Valle' });
    sesion.roles.set(['client']);
    sesion.estado.set('activa');
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LayoutComponent);
    fixture.detectChanges();
    http.expectOne('/api/auth/establishments').flush([
      { organizationId: 1, name: 'Iron Valle' },
      { organizationId: 2, name: 'Vital Studio' }
    ]);
    http.expectOne('/api/branches').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(el().querySelector('select')).toBeNull();
    const boton = el().querySelector<HTMLButtonElement>('.gimnasio-boton')!;
    expect(boton.textContent).toContain('Iron Valle');
    expect(boton.getAttribute('aria-haspopup')).toBe('menu');
    boton.click();
    fixture.detectChanges();
    const opciones = Array.from(el().querySelectorAll('.gimnasio-opciones [role="menuitemradio"]'));
    expect(opciones.map((o) => o.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Iron Valle✓', 'Vital Studio']);
    expect(opciones[0].getAttribute('aria-checked')).toBe('true');
    expect(opciones[1].getAttribute('aria-checked')).toBe('false');
  });

  it('la barra inferior de 5 destinos solo aparece para el Cliente con gimnasio (N7)', async () => {
    await montar(['client']);
    const destinos = Array.from(el().querySelectorAll('nav[aria-label="Destinos principales"] a')).map((a) =>
      a.textContent?.trim()
    );
    expect(destinos).toEqual(['Inicio', 'Rutinas', 'Entrenar', 'Clases', 'Progreso']);
    expect(el().querySelector('.barra-inferior a.central')?.getAttribute('aria-label')).toBe('Entrenar: abrir mis rutinas');

    TestBed.resetTestingModule();
    await montar(['staff', 'trainer']);
    expect(el().querySelector('nav[aria-label="Destinos principales"]')).toBeNull();
  });

  it('muestra las migas de pan en la cabecera de contenido (N6)', async () => {
    await montar(['client']);
    const migas = el().querySelector('app-migajas nav');
    expect(migas?.getAttribute('aria-label')).toBe('Migas de pan');
    expect(migas?.textContent).toContain('Inicio');
  });
});
