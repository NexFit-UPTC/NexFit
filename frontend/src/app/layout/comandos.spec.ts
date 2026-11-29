import { comandosParaGrupos } from './comandos';
import type { GrupoVisible } from './layout.component';

const GRUPO_CLIENTE: GrupoVisible[] = [
  {
    titulo: 'Cliente',
    esConfiguracion: false,
    opciones: [
      { ruta: '/inicio', titulo: 'Inicio' },
      { ruta: '/rutinas', titulo: 'Rutinas' },
      { ruta: '/clases-reservas', titulo: 'Clases y reservas' },
      { ruta: '/progreso', titulo: 'Mi progreso' }
    ]
  },
  { titulo: 'Cuenta', esConfiguracion: false, esCuenta: true, opciones: [{ ruta: '/mi-perfil', titulo: 'Mi perfil' }] }
];

const GRUPO_STAFF: GrupoVisible[] = [
  {
    titulo: 'Recepción',
    esConfiguracion: false,
    opciones: [
      { ruta: '/recepcion', titulo: 'Recepción' },
      { ruta: '/clientes', titulo: 'Clientes' },
      { ruta: '/membresias', titulo: 'Membresías y pagos' },
      { ruta: '/clases', titulo: 'Clases y reservas' },
      { ruta: '/equipos', titulo: 'Equipos' }
    ]
  },
  { titulo: 'Cuenta', esConfiguracion: false, esCuenta: true, opciones: [{ ruta: '/mi-perfil', titulo: 'Mi perfil' }] }
];

describe('comandosParaGrupos', () => {
  it('sin consulta lista las secciones del menú del rol más Mi perfil', () => {
    const titulos = comandosParaGrupos(GRUPO_CLIENTE, ['client'], '').map((c) => c.titulo);
    expect(titulos).toEqual(['Inicio', 'Rutinas', 'Clases y reservas', 'Mi progreso', 'Mi perfil']);
  });

  it('al staff le ofrece registrar la entrada y no al cliente', () => {
    expect(comandosParaGrupos(GRUPO_STAFF, ['staff'], '').some((c) => c.titulo === 'Registrar entrada')).toBe(true);
    expect(comandosParaGrupos(GRUPO_CLIENTE, ['client'], '').some((c) => c.titulo === 'Registrar entrada')).toBe(false);
  });

  it('filtra por texto sin distinguir acentos ni mayúsculas', () => {
    const titulos = comandosParaGrupos(GRUPO_STAFF, ['staff'], 'MEMBRESIA').map((c) => c.titulo);
    expect(titulos).toContain('Membresías y pagos');
    expect(titulos).not.toContain('Clientes');
  });

  it('con nombre ofrece buscar al cliente en Clientes con el filtro aplicado', () => {
    const comandos = comandosParaGrupos(GRUPO_STAFF, ['staff'], 'Laura Gómez');
    expect(comandos).toContainEqual({
      titulo: 'Buscar cliente «Laura Gómez»',
      detalle: 'Clientes',
      ruta: '/clientes',
      queryParams: { q: 'Laura Gómez' }
    });
  });

  it('al cliente le ofrece buscar el ejercicio y no el equipo ni el cliente', () => {
    const comandos = comandosParaGrupos(GRUPO_CLIENTE, ['client'], 'prensa');
    expect(comandos.some((c) => c.ruta === '/ejercicios' && c.queryParams?.['q'] === 'prensa')).toBe(true);
    expect(comandos.some((c) => c.ruta === '/clientes')).toBe(false);
    expect(comandos.some((c) => c.ruta === '/equipos')).toBe(false);
  });

  it('al administrador le ofrece buscar el equipo y no el cliente', () => {
    const comandos = comandosParaGrupos(GRUPO_STAFF, ['admin'], 'prensa 45');
    expect(comandos.some((c) => c.ruta === '/equipos' && c.queryParams?.['q'] === 'prensa 45')).toBe(true);
    expect(comandos.some((c) => c.ruta === '/clientes')).toBe(false);
  });
});
