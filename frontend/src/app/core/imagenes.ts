/**
 * Imágenes de equipos y ejercicios (NEX-162).
 *
 * Prioridad:
 * 1. La imagen propia del registro (`imageUrl`) que puso un Administrador o el Master.
 * 2. Una foto real por nombre: primero el nombre exacto del catálogo global, luego palabras clave (sirve para los
 *    ejercicios y equipos que crea cada gimnasio).
 * 3. Una foto real por categoría o grupo muscular.
 * 4. Si la foto no carga, la plantilla cae a la ilustración (`ilustracionEquipo` / `ilustracionEjercicio`).
 *
 * Las ilustraciones por categoría (`/img/equipos/*.svg`, `/img/ejercicios/*.svg`) que guardó el seed `demo` no cuentan
 * como imagen propia: se reemplazan por la foto.
 *
 * Las fotos son de free-exercise-db (https://github.com/yuhonas/free-exercise-db), de dominio público (Unlicense):
 * personas reales en un gimnasio real. Ver `public/img/fotos/README.md`.
 */

const FOTOS = '/img/fotos';

function normalizar(texto: string | null | undefined): string {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Las ilustraciones genéricas del propio sitio no son una imagen elegida por el gimnasio. */
function esImagenPropia(url: string | null | undefined): url is string {
  return !!url && !/^\/img\/(equipos|ejercicios)\/[a-z-]+\.svg$/.test(url);
}

// ---------------------------------------------------------------- Ejercicios

/** Nombre exacto del catálogo global (`bootstrap/exercises.txt`) → foto. Cada foto tiene dos tiempos: `-0` y `-1`. */
const EJERCICIO_POR_NOMBRE: Record<string, string> = {
  'press de banca plano': 'press-banca-plano',
  'press inclinado con mancuernas': 'press-inclinado-mancuernas',
  'aperturas con mancuernas': 'aperturas-mancuernas',
  'flexiones de pecho': 'flexiones-pecho',
  'fondos en paralelas': 'fondos-paralelas',
  dominadas: 'dominadas',
  'jalon al pecho': 'jalon-pecho',
  'remo con barra': 'remo-barra',
  'remo con mancuerna a una mano': 'remo-mancuerna',
  'peso muerto': 'peso-muerto',
  'sentadilla con barra': 'sentadilla-barra',
  'prensa de piernas': 'prensa-piernas',
  zancadas: 'zancadas',
  'peso muerto rumano': 'peso-muerto-rumano',
  'extension de cuadriceps en maquina': 'extension-cuadriceps',
  'curl femoral en maquina': 'curl-femoral',
  'elevacion de talones de pie': 'elevacion-talones',
  'puente de gluteos': 'puente-gluteos',
  'hip thrust con barra': 'hip-thrust',
  'press militar con barra': 'press-militar',
  'elevaciones laterales con mancuernas': 'elevaciones-laterales',
  'vuelos posteriores con mancuernas': 'vuelos-posteriores',
  'curl de biceps con barra': 'curl-biceps-barra',
  'curl martillo con mancuernas': 'curl-martillo',
  'extension de triceps en polea': 'extension-triceps-polea',
  'press frances': 'press-frances',
  'plancha abdominal': 'plancha',
  'crunch abdominal': 'crunch',
  'elevacion de piernas colgado': 'elevacion-piernas-colgado',
  'giro ruso': 'giro-ruso',
  'caminata en cinta': 'caminata-cinta',
  'trote en cinta': 'trote-cinta',
  'bicicleta estatica': 'bicicleta-estatica',
  eliptica: 'eliptica',
  'saltar la cuerda': 'saltar-cuerda',
  burpees: 'burpees',
  'estiramiento de isquiotibiales': 'estiramiento-isquiotibiales',
  'rotacion toracica en cuadrupedia': 'rotacion-toracica',
  'movilidad de cadera 90/90': 'movilidad-cadera'
};

/** Palabras clave para ejercicios propios de cada gimnasio. El orden importa: lo más específico primero. */
const EJERCICIO_POR_PALABRA: [RegExp, string][] = [
  [/peso muerto rumano|rumano/, 'peso-muerto-rumano'],
  [/peso muerto/, 'peso-muerto'],
  [/hip thrust/, 'hip-thrust'],
  [/puente/, 'puente-gluteos'],
  [/sentadilla|squat/, 'sentadilla-barra'],
  [/prensa/, 'prensa-piernas'],
  [/zancada|estocada|lunge/, 'zancadas'],
  [/extension de cuadriceps|cuadriceps/, 'extension-cuadriceps'],
  [/femoral/, 'curl-femoral'],
  [/talon|pantorrilla|gemelo/, 'elevacion-talones'],
  [/press (de )?banca|press plano/, 'press-banca-plano'],
  [/inclinado/, 'press-inclinado-mancuernas'],
  [/apertura|pec deck|mariposa/, 'aperturas-mancuernas'],
  [/flexion|push ?up|lagartija/, 'flexiones-pecho'],
  [/fondo|paralela/, 'fondos-paralelas'],
  [/dominada|pull ?up/, 'dominadas'],
  [/jalon|polea al pecho/, 'jalon-pecho'],
  [/remo con mancuerna/, 'remo-mancuerna'],
  [/remo/, 'remo-barra'],
  [/press militar|press de hombro|press hombro/, 'press-militar'],
  [/lateral/, 'elevaciones-laterales'],
  [/posterior|pajaro/, 'vuelos-posteriores'],
  [/martillo/, 'curl-martillo'],
  [/curl/, 'curl-biceps-barra'],
  [/frances|rompecraneos/, 'press-frances'],
  [/tricep/, 'extension-triceps-polea'],
  [/plancha/, 'plancha'],
  [/crunch|abdominal/, 'crunch'],
  [/elevacion de piernas/, 'elevacion-piernas-colgado'],
  [/giro|russian/, 'giro-ruso'],
  [/trote|correr|carrera/, 'trote-cinta'],
  [/caminata|cinta|caminadora/, 'caminata-cinta'],
  [/bicicleta|spinning|ciclismo/, 'bicicleta-estatica'],
  [/eliptic/, 'eliptica'],
  [/cuerda|comba/, 'saltar-cuerda'],
  [/burpee|escalador|mountain/, 'burpees'],
  [/isquio|estiramiento/, 'estiramiento-isquiotibiales'],
  [/toracic|cuadrupedia|gato/, 'rotacion-toracica'],
  [/cadera|movilidad/, 'movilidad-cadera']
];

/** Grupo muscular → foto representativa. */
const EJERCICIO_POR_GRUPO: [RegExp, string][] = [
  [/pecho|pectoral/, 'press-banca-plano'],
  [/espalda|dorsal|lumbar/, 'dominadas'],
  [/hombro|deltoid/, 'press-militar'],
  [/bicep|antebrazo/, 'curl-biceps-barra'],
  [/tricep/, 'extension-triceps-polea'],
  [/brazo/, 'curl-martillo'],
  [/gluteo|cadera/, 'hip-thrust'],
  [/pierna|cuadricep|femoral|pantorrilla/, 'sentadilla-barra'],
  [/core|abdom|oblicuo/, 'plancha'],
  [/cardio|resistencia/, 'trote-cinta'],
  [/movilidad|flexibilidad|estiramiento/, 'estiramiento-isquiotibiales'],
  [/cuerpo completo|funcional/, 'burpees']
];

interface EjercicioConImagen {
  imageUrl: string | null;
  muscleGroup: string | null;
  name?: string | null;
  exerciseName?: string | null;
}

function claveEjercicio(e: EjercicioConImagen): string | null {
  const nombre = normalizar(e.name ?? e.exerciseName);
  if (nombre) {
    const exacta = EJERCICIO_POR_NOMBRE[nombre];
    if (exacta) return exacta;
    const porPalabra = EJERCICIO_POR_PALABRA.find(([re]) => re.test(nombre));
    if (porPalabra) return porPalabra[1];
  }
  const grupo = normalizar(e.muscleGroup);
  return EJERCICIO_POR_GRUPO.find(([re]) => re.test(grupo))?.[1] ?? null;
}

export function imagenEjercicio(e: EjercicioConImagen): string {
  if (esImagenPropia(e.imageUrl)) return e.imageUrl;
  const clave = claveEjercicio(e);
  return clave ? `${FOTOS}/ejercicios/${clave}-0.jpg` : ilustracionEjercicio(e);
}

/**
 * Los dos tiempos del movimiento (posición inicial y final) para animar el ejercicio en «Entrenando».
 * Con imagen propia o sin foto, devuelve una sola imagen.
 */
export function fotosEjercicio(e: EjercicioConImagen): string[] {
  if (esImagenPropia(e.imageUrl)) return [e.imageUrl];
  const clave = claveEjercicio(e);
  return clave ? [0, 1].map((i) => `${FOTOS}/ejercicios/${clave}-${i}.jpg`) : [ilustracionEjercicio(e)];
}

/** Ilustración por grupo muscular: respaldo cuando la foto no carga. */
export function ilustracionEjercicio(e: { muscleGroup: string | null }): string {
  const g = normalizar(e.muscleGroup);
  if (/pecho|pectoral/.test(g)) return '/img/ejercicios/pecho.svg';
  if (/espalda|dorsal|lumbar/.test(g)) return '/img/ejercicios/espalda.svg';
  if (/hombro|deltoid/.test(g)) return '/img/ejercicios/hombros.svg';
  if (/brazo|bicep|tricep|antebrazo/.test(g)) return '/img/ejercicios/brazos.svg';
  if (/pierna|gluteo|cuadricep|femoral|pantorrilla|cadera/.test(g)) return '/img/ejercicios/piernas.svg';
  if (/core|abdom|oblicuo/.test(g)) return '/img/ejercicios/core.svg';
  if (/cardio|resistencia/.test(g)) return '/img/ejercicios/cardio.svg';
  return '/img/ejercicios/default.svg';
}

// ---------------------------------------------------------------- Equipos

/** Nombre del equipo (seeds `demo` y `massive` y nombres habituales) → foto. Lo más específico primero. */
const EQUIPO_POR_PALABRA: [RegExp, string][] = [
  [/bicicleta|spinning|spin\b/, 'bicicleta'],
  [/caminadora|cinta|treadmill/, 'caminadora'],
  [/eliptic/, 'eliptica'],
  [/escaladora|escalera|stair/, 'escaladora'],
  [/remo/, 'remo'],
  [/banco inclinado/, 'banco-inclinado'],
  [/banco ajustable/, 'banco-ajustable'],
  [/banco/, 'banco-plano'],
  [/jaula|rack|sentadilla|smith/, 'jaula-sentadillas'],
  [/abductor|aductor/, 'abductores'],
  [/pecho|pec deck|mariposa/, 'maquina-pecho'],
  [/polea alta y baja|cruce de poleas|crossover/, 'polea-alta-baja'],
  [/polea|jalon/, 'polea-alta'],
  [/prensa/, 'prensa-piernas'],
  [/colchoneta|tapete|yoga|mat\b/, 'colchonetas'],
  [/kettlebell|pesa rusa/, 'kettlebells'],
  [/trx|suspension/, 'trx'],
  [/barra|disco/, 'barra-olimpica'],
  [/mancuerna/, 'mancuernas']
];

const EQUIPO_POR_CATEGORIA: [RegExp, string][] = [
  [/cardio/, 'caminadora'],
  [/fuerza|maquina/, 'prensa-piernas'],
  [/libre|pesa/, 'mancuernas'],
  [/funcional/, 'kettlebells']
];

interface EquipoConImagen {
  imageUrl: string | null;
  category: string | null;
  name?: string | null;
}

export function imagenEquipo(e: EquipoConImagen): string {
  if (esImagenPropia(e.imageUrl)) return e.imageUrl;
  const nombre = normalizar(e.name);
  const categoria = normalizar(e.category);
  const clave =
    (nombre && EQUIPO_POR_PALABRA.find(([re]) => re.test(nombre))?.[1]) ||
    EQUIPO_POR_CATEGORIA.find(([re]) => re.test(categoria))?.[1];
  return clave ? `${FOTOS}/equipos/${clave}.jpg` : ilustracionEquipo(e);
}

/** Ilustración por categoría: respaldo cuando la foto no carga. */
export function ilustracionEquipo(e: { category: string | null }): string {
  const c = normalizar(e.category);
  if (/cardio|caminadora|cinta|bicicleta|eliptic|remo/.test(c)) return '/img/equipos/cardio.svg';
  if (/fuerza|maquina|poleas?|prensa/.test(c)) return '/img/equipos/fuerza.svg';
  if (/libre|mancuerna|barra|disco|pesa/.test(c)) return '/img/equipos/libres.svg';
  if (/funcional|kettle|pesa rusa|cuerda|trx/.test(c)) return '/img/equipos/funcional.svg';
  return '/img/equipos/default.svg';
}

/** Cambia una foto que no cargó por su ilustración, una sola vez (sin bucles de error). */
export function usarRespaldo(evento: Event, ilustracion: string): void {
  const img = evento.target as HTMLImageElement;
  img.onerror = null;
  if (!img.src.endsWith(ilustracion)) img.src = ilustracion;
}

// ---------------------------------------------------------------- Portada

/** Fotos que rotan en la portada pública y en el Inicio del Cliente. */
export const FOTOS_PORTADA: { src: string; alt: string }[] = [
  { src: `${FOTOS}/equipos/caminadora.jpg`, alt: 'Persona corriendo en una caminadora del gimnasio' },
  { src: `${FOTOS}/ejercicios/sentadilla-barra-0.jpg`, alt: 'Hombre listo para una sentadilla con barra en la jaula' },
  { src: `${FOTOS}/equipos/kettlebells.jpg`, alt: 'Hombre entrenando con una pesa rusa' },
  { src: `${FOTOS}/ejercicios/press-militar-1.jpg`, alt: 'Press militar con barra sobre la cabeza' },
  { src: `${FOTOS}/equipos/prensa-piernas.jpg`, alt: 'Máquina de prensa de piernas' }
];
