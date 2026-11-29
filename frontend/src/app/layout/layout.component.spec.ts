import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SessionService } from '../core/session.service';
import { LayoutComponent, menuParaRoles } from './layout.component';

const titulos = (roles: string[]) => menuParaRoles(roles).flatMap((g) => g.opciones.map((o) => o.titulo));
const rutas = (roles: string[]) => menuParaRoles(roles).flatMap((g) => g.opciones.map((o) => o.ruta));

describe('menuParaRoles (menú lateral por rol)', () => {
  it('el Cliente ve Inicio, Rutinas, Clases y reservas, Mi progreso y Perfil, sin código de ingreso', () => {
    expect(titulos(['client'])).toEqual(['Inicio', 'Rutinas', 'Clases y reservas', 'Mi progreso', 'Perfil']);
    expect(rutas(['client'])).toEqual(['/inicio', '/rutinas', '/clases-reservas', '/progreso', '/mi-perfil']);
  });

  it('el Entrenador ve Mis alumnos, Rutinas, Mis clases, Ejercicios y Perfil', () => {
    expect(titulos(['trainer'])).toEqual(['Mis alumnos', 'Rutinas', 'Mis clases', 'Ejercicios', 'Perfil']);
  });

  it('Recepción ve Recepción, Clientes, Membresías y pagos, Clases y reservas y Equipos', () => {
    expect(titulos(['staff'])).toEqual(['Recepción', 'Clientes', 'Membresías y pagos', 'Clases y reservas', 'Equipos']);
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
  });

  it('el Administrador no tiene «Clientes» en el menú: /clientes es solo de Recepción (NEX-153)', () => {
    expect(titulos(['admin'])).not.toContain('Clientes');
    expect(rutas(['admin'])).not.toContain('/clientes');
  });

  it('el Administrador abre «Membresías y pagos» y «Planes y sedes» en una sola ruta cada una (NEX-153)', () => {
    expect(rutas(['admin'])).toEqual([
      '/panel', '/personal', '/clases', '/equipos', '/membresias', '/planes', '/auditoria', '/apariencia'
    ]);
    expect(rutas(['admin'])).not.toContain('/sedes');
    expect(rutas(['admin'])).not.toContain('/pagos');
  });

  it('el menú de Recepción y el del Master no cambian con la pantalla del Administrador (NEX-153)', () => {
    expect(rutas(['staff'])).toEqual(['/recepcion', '/clientes', '/membresias', '/clases', '/equipos']);
    expect(rutas(['master'])).toEqual(['/panel', '/establecimientos', '/eps', '/auditoria']);
  });

  it('un Administrador que también es Recepción ve cada ruta una sola vez (NEX-153)', () => {
    const todas = rutas(['admin', 'staff']);
    expect(new Set(todas).size).toBe(todas.length);
    expect(todas).toContain('/recepcion');
    expect(todas).toContain('/membresias');
  });

  it('el Master ve Plataforma, Gimnasios, Catálogo de EPS y Auditoría', () => {
    expect(titulos(['master'])).toEqual(['Plataforma', 'Gimnasios', 'Catálogo de EPS', 'Auditoría']);
  });

  it('con varios roles hay un grupo por rol y ninguna ruta se repite', () => {
    const grupos = menuParaRoles(['staff', 'trainer']);
    expect(grupos.map((g) => g.titulo)).toEqual(['Recepción', 'Entrenador']);
    const todas = rutas(['staff', 'trainer']);
    expect(new Set(todas).size).toBe(todas.length);
    // /clases la aporta Recepción; el Entrenador no la repite.
    expect(todas.filter((r) => r === '/clases')).toHaveLength(1);
    expect(grupos[1].opciones.map((o) => o.titulo)).toEqual(['Mis alumnos', 'Rutinas', 'Ejercicios', 'Perfil']);
  });

  it('cada opción apunta a una ruta única dentro de su grupo y ningún rol ve opciones de otro', () => {
    expect(titulos(['client'])).not.toContain('Equipos');
    expect(titulos(['staff'])).not.toContain('Planes y sedes');
    expect(titulos(['trainer'])).not.toContain('Clientes');
  });

  it('sin roles el menú queda vacío', () => {
    expect(menuParaRoles([])).toEqual([]);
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
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('muestra el menú del Cliente, el rol, el gimnasio y el pie con avatar, nombre y rol', async () => {
    await montar(['client']);

    const enlaces = Array.from(el().querySelectorAll('nav a')).map((a) => a.textContent?.trim());
    expect(enlaces).toEqual(['Inicio', 'Rutinas', 'Clases y reservas', 'Mi progreso', 'Perfil']);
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

  it('marca con aria-current="page" solo la opción activa', async () => {
    await montar(['client']);
    await TestBed.inject(Router).navigateByUrl('/rutinas');
    fixture.detectChanges();

    const actuales = Array.from(el().querySelectorAll('nav a[aria-current="page"]')).map((a) => a.textContent?.trim());
    expect(actuales).toEqual(['Rutinas']);
  });
});
