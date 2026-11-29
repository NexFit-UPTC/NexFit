import { FOTO_INICIO, ilustracionEjercicio, ilustracionEquipo, imagenEjercicio, imagenEquipo } from './imagenes';

describe('imagenes por defecto', () => {
  it('usa la imagen propia cuando existe, por encima de la foto genérica', () => {
    expect(imagenEquipo({ imageUrl: 'https://cdn/x.png', category: 'Cardio' })).toBe('https://cdn/x.png');
    expect(imagenEquipo({ imageUrl: 'https://cdn/p.png', category: 'Fuerza' })).toBe('https://cdn/p.png');
    expect(imagenEjercicio({ imageUrl: '/img/a.svg', muscleGroup: 'Pecho' })).toBe('/img/a.svg');
    expect(imagenEjercicio({ imageUrl: 'https://cdn/e.png', muscleGroup: 'Piernas' })).toBe('https://cdn/e.png');
  });

  it('elige la foto de la propuesta por categoría de equipo, sin distinguir acentos ni mayúsculas', () => {
    const e = (category: string | null) => imagenEquipo({ imageUrl: null, category });
    expect(e('CARDIO')).toBe('/img/equipos/cardio.svg');
    expect(e('Máquina de fuerza')).toBe('/img/propuesta/jaula-potencia.jpg');
    expect(e('Pesas libres')).toBe('/img/propuesta/rack-mancuernas.jpg');
    expect(e('Funcional')).toBe('/img/equipos/funcional.svg');
    expect(e(null)).toBe('/img/propuesta/agarre-barra.jpg');
    expect(e('Otra cosa')).toBe('/img/propuesta/agarre-barra.jpg');
  });

  it('elige la ilustración del equipo por categoría como respaldo', () => {
    const e = (category: string | null) => ilustracionEquipo({ category });
    expect(e('CARDIO')).toBe('/img/equipos/cardio.svg');
    expect(e('Máquina de fuerza')).toBe('/img/equipos/fuerza.svg');
    expect(e('Pesas libres')).toBe('/img/equipos/libres.svg');
    expect(e('Funcional')).toBe('/img/equipos/funcional.svg');
    expect(e(null)).toBe('/img/equipos/default.svg');
    expect(e('Otra cosa')).toBe('/img/equipos/default.svg');
  });

  it('elige la foto de la propuesta por grupo muscular del ejercicio', () => {
    const g = (muscleGroup: string | null) => imagenEjercicio({ imageUrl: null, muscleGroup });
    expect(g('Pecho')).toBe('/img/ejercicios/pecho.svg');
    expect(g('Espalda')).toBe('/img/propuesta/peso-muerto-barra.jpg');
    expect(g('Hombros')).toBe('/img/propuesta/press-hombros-barra.jpg');
    expect(g('Bíceps')).toBe('/img/propuesta/manos-mancuernas.jpg');
    expect(g('Glúteos')).toBe('/img/propuesta/agarre-barra.jpg');
    expect(g('Abdomen')).toBe('/img/ejercicios/core.svg');
    expect(g('Cardio')).toBe('/img/ejercicios/cardio.svg');
    expect(g(null)).toBe('/img/propuesta/jaula-potencia.jpg');
  });

  it('elige la ilustración del ejercicio por grupo muscular como respaldo', () => {
    const g = (muscleGroup: string | null) => ilustracionEjercicio({ muscleGroup });
    expect(g('Pecho')).toBe('/img/ejercicios/pecho.svg');
    expect(g('Espalda')).toBe('/img/ejercicios/espalda.svg');
    expect(g('Hombros')).toBe('/img/ejercicios/hombros.svg');
    expect(g('Bíceps')).toBe('/img/ejercicios/brazos.svg');
    expect(g('Glúteos')).toBe('/img/ejercicios/piernas.svg');
    expect(g('Abdomen')).toBe('/img/ejercicios/core.svg');
    expect(g('Cardio')).toBe('/img/ejercicios/cardio.svg');
    expect(g(null)).toBe('/img/ejercicios/default.svg');
  });

  it('la foto del Inicio es el agarre de barra, la más usada en la propuesta', () => {
    expect(FOTO_INICIO).toBe('/img/propuesta/agarre-barra.jpg');
  });
});
