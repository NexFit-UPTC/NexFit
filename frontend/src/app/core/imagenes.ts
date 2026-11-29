/**
 * Imagen por defecto cuando un equipo o ejercicio no trae `imageUrl`.
 *
 * Prioridad (la misma de la propuesta, pantalla «Máquinas»): la foto propia de
 * la sede (`imageUrl`) siempre gana; si no hay, va la foto genérica de la
 * propuesta según la categoría o el grupo muscular; y si la foto no carga, la
 * plantilla cae a la ilustración (`ilustracionEquipo` / `ilustracionEjercicio`).
 *
 * Las fotos son 6 fotos reales de gimnasio subidas a la herramienta de diseño
 * (ver `public/img/propuesta/README.md` para la correspondencia con los
 * archivos originales y la procedencia: licencia sin verificar, solo para el
 * proyecto y la demo). Viven en `public/img/propuesta/` porque el build solo
 * sirve la carpeta `public/` (ver `angular.json`).
 */

const FOTOS = '/img/propuesta';

function sinAcentos(texto: string | null | undefined): string {
  return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Foto genérica de la propuesta para una categoría de equipo, o null si la categoría no tiene foto. */
function fotoEquipoPorCategoria(categoria: string): string | null {
  if (/cardio|caminadora|cinta|bicicleta|eliptic|remo/.test(categoria)) return null;
  if (/fuerza|maquina|poleas?|prensa/.test(categoria)) return `${FOTOS}/jaula-potencia.jpg`;
  if (/libre|mancuerna|barra|disco|pesa/.test(categoria)) return `${FOTOS}/rack-mancuernas.jpg`;
  if (/funcional|kettle|pesa rusa|cuerda|trx/.test(categoria)) return null;
  return `${FOTOS}/agarre-barra.jpg`;
}

export function imagenEquipo(e: { imageUrl: string | null; category: string | null }): string {
  if (e.imageUrl) return e.imageUrl;
  return fotoEquipoPorCategoria(sinAcentos(e.category)) ?? ilustracionEquipo(e);
}

/** Ilustración por categoría, sin foto: respaldo cuando la foto no carga. */
export function ilustracionEquipo(e: { category: string | null }): string {
  const c = sinAcentos(e.category);
  if (/cardio|caminadora|cinta|bicicleta|eliptic|remo/.test(c)) return '/img/equipos/cardio.svg';
  if (/fuerza|maquina|poleas?|prensa/.test(c)) return '/img/equipos/fuerza.svg';
  if (/libre|mancuerna|barra|disco|pesa/.test(c)) return '/img/equipos/libres.svg';
  if (/funcional|kettle|pesa rusa|cuerda|trx/.test(c)) return '/img/equipos/funcional.svg';
  return '/img/equipos/default.svg';
}

/** Foto genérica de la propuesta para un grupo muscular, o null si el grupo no tiene foto. */
function fotoEjercicioPorGrupo(grupo: string): string | null {
  if (/pecho|pectoral/.test(grupo)) return null;
  if (/espalda|dorsal|lumbar/.test(grupo)) return `${FOTOS}/peso-muerto-barra.jpg`;
  if (/hombro|deltoid/.test(grupo)) return `${FOTOS}/press-hombros-barra.jpg`;
  if (/brazo|bicep|tricep|antebrazo/.test(grupo)) return `${FOTOS}/manos-mancuernas.jpg`;
  if (/pierna|gluteo|cuadricep|femoral|pantorrilla|cadera/.test(grupo)) return `${FOTOS}/agarre-barra.jpg`;
  if (/core|abdom|oblicuo/.test(grupo)) return null;
  if (/cardio|resistencia/.test(grupo)) return null;
  return `${FOTOS}/jaula-potencia.jpg`;
}

export function imagenEjercicio(e: { imageUrl: string | null; muscleGroup: string | null }): string {
  if (e.imageUrl) return e.imageUrl;
  return fotoEjercicioPorGrupo(sinAcentos(e.muscleGroup)) ?? ilustracionEjercicio(e);
}

/** Ilustración por grupo muscular, sin foto: respaldo cuando la foto no carga. */
export function ilustracionEjercicio(e: { muscleGroup: string | null }): string {
  const g = sinAcentos(e.muscleGroup);
  if (/pecho|pectoral/.test(g)) return '/img/ejercicios/pecho.svg';
  if (/espalda|dorsal|lumbar/.test(g)) return '/img/ejercicios/espalda.svg';
  if (/hombro|deltoid/.test(g)) return '/img/ejercicios/hombros.svg';
  if (/brazo|bicep|tricep|antebrazo/.test(g)) return '/img/ejercicios/brazos.svg';
  if (/pierna|gluteo|cuadricep|femoral|pantorrilla|cadera/.test(g)) return '/img/ejercicios/piernas.svg';
  if (/core|abdom|oblicuo/.test(g)) return '/img/ejercicios/core.svg';
  if (/cardio|resistencia/.test(g)) return '/img/ejercicios/cardio.svg';
  return '/img/ejercicios/default.svg';
}

/** Foto principal del Inicio del cliente: agarre de barra, la más usada en la propuesta. */
export const FOTO_INICIO = `${FOTOS}/agarre-barra.jpg`;
