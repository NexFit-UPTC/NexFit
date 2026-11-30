import { FOTOS_PORTADA, fotosEjercicio, ilustracionEjercicio, ilustracionEquipo, imagenEjercicio, imagenEquipo } from './imagenes';

describe('imagenes (NEX-162)', () => {
  it('usa la imagen propia cuando existe', () => {
    expect(imagenEquipo({ imageUrl: 'https://cdn/x.png', category: 'Cardio', name: 'Caminadora' })).toBe('https://cdn/x.png');
    expect(imagenEjercicio({ imageUrl: '/img/sedes/mia.jpg', muscleGroup: 'Pecho', name: 'Press de banca plano' })).toBe('/img/sedes/mia.jpg');
  });

  it('no toma como propia la ilustración genérica que guardó el seed', () => {
    expect(imagenEquipo({ imageUrl: '/img/equipos/cardio.svg', category: 'Cardio', name: 'Caminadora Pro X1' })).toBe(
      '/img/fotos/equipos/caminadora.jpg'
    );
  });

  it('elige la foto del ejercicio por su nombre exacto del catálogo, sin distinguir acentos ni mayúsculas', () => {
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: 'Espalda', name: 'Jalón al pecho' })).toBe('/img/fotos/ejercicios/jalon-pecho-0.jpg');
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: 'Piernas', exerciseName: 'EXTENSIÓN DE CUÁDRICEPS EN MÁQUINA' })).toBe(
      '/img/fotos/ejercicios/extension-cuadriceps-0.jpg'
    );
  });

  it('reconoce por palabra clave los ejercicios propios de un gimnasio', () => {
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: 'Piernas', name: 'Sentadilla goblet' })).toBe('/img/fotos/ejercicios/sentadilla-barra-0.jpg');
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: 'Pecho', name: 'Press inclinado en máquina' })).toBe(
      '/img/fotos/ejercicios/press-inclinado-mancuernas-0.jpg'
    );
  });

  it('cae a la foto del grupo muscular y, sin grupo conocido, a la ilustración', () => {
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: 'Glúteos', name: 'Patada de burro' })).toBe('/img/fotos/ejercicios/hip-thrust-0.jpg');
    expect(imagenEjercicio({ imageUrl: null, muscleGroup: null, name: 'Algo nuevo' })).toBe('/img/ejercicios/default.svg');
  });

  it('da los dos tiempos del movimiento para animar Entrenando', () => {
    expect(fotosEjercicio({ imageUrl: null, muscleGroup: 'Core', exerciseName: 'Plancha abdominal' })).toEqual([
      '/img/fotos/ejercicios/plancha-0.jpg',
      '/img/fotos/ejercicios/plancha-1.jpg'
    ]);
    expect(fotosEjercicio({ imageUrl: 'https://cdn/a.jpg', muscleGroup: 'Core' })).toEqual(['https://cdn/a.jpg']);
  });

  it('elige la foto del equipo por nombre y, si no, por categoría', () => {
    const e = (name: string, category: string | null) => imagenEquipo({ imageUrl: null, category, name });
    expect(e('Bicicleta de spinning #12', 'Cardio')).toBe('/img/fotos/equipos/bicicleta.jpg');
    expect(e('Banco inclinado #3', 'Fuerza')).toBe('/img/fotos/equipos/banco-inclinado.jpg');
    expect(e('Polea alta y baja', 'Fuerza')).toBe('/img/fotos/equipos/polea-alta-baja.jpg');
    expect(e('Kettlebells (juego)', 'Peso libre')).toBe('/img/fotos/equipos/kettlebells.jpg');
    expect(e('Equipo raro', 'Funcional')).toBe('/img/fotos/equipos/kettlebells.jpg');
    expect(e('Equipo raro', null)).toBe('/img/equipos/default.svg');
  });

  it('mantiene las ilustraciones de respaldo por categoría y grupo', () => {
    expect(ilustracionEquipo({ category: 'Pesas libres' })).toBe('/img/equipos/libres.svg');
    expect(ilustracionEjercicio({ muscleGroup: 'Bíceps' })).toBe('/img/ejercicios/brazos.svg');
  });

  it('la portada trae varias fotos con texto alternativo', () => {
    expect(FOTOS_PORTADA.length).toBeGreaterThan(2);
    expect(FOTOS_PORTADA.every((f) => f.alt.length > 0)).toBe(true);
  });
});
