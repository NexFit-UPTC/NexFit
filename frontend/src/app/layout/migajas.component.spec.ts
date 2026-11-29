import { migajasPara } from './migajas.component';

describe('migajasPara', () => {
  it('la raíz es solo Inicio', () => {
    expect(migajasPara('/')).toEqual([{ etiqueta: 'Inicio', ruta: '/' }]);
  });

  it('arma una miga por sección conocida', () => {
    expect(migajasPara('/membresias')).toEqual([
      { etiqueta: 'Inicio', ruta: '/' },
      { etiqueta: 'Membresías y pagos', ruta: '/membresias' }
    ]);
  });

  it('nombra la hoja del modo enfoque sin miga para el id', () => {
    expect(migajasPara('/rutinas/12/entrenar')).toEqual([
      { etiqueta: 'Inicio', ruta: '/' },
      { etiqueta: 'Rutinas', ruta: '/rutinas' },
      { etiqueta: 'Entrenar', ruta: null }
    ]);
  });

  it('nombra la ficha del alumno y el detalle del gimnasio', () => {
    expect(migajasPara('/mis-alumnos/4')).toEqual([
      { etiqueta: 'Inicio', ruta: '/' },
      { etiqueta: 'Mis alumnos', ruta: '/mis-alumnos' },
      { etiqueta: 'Ficha del alumno', ruta: null }
    ]);
    expect(migajasPara('/gimnasios/9')).toEqual([
      { etiqueta: 'Inicio', ruta: '/' },
      { etiqueta: 'Gimnasio', ruta: null }
    ]);
  });

  it('ignora la consulta y el fragmento, y sin sección conocida deja solo la raíz', () => {
    expect(migajasPara('/clientes?q=Laura#lista')).toEqual([
      { etiqueta: 'Inicio', ruta: '/' },
      { etiqueta: 'Clientes', ruta: '/clientes' }
    ]);
    expect(migajasPara('/ruta-que-no-existe')).toEqual([{ etiqueta: 'Inicio', ruta: '/' }]);
  });
});
