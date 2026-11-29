/** Fechas en la zona horaria del gimnasio (RN-27), nunca en la del navegador ni la del servidor. */

/** Hora (0-23) de un instante ISO en la zona dada. */
export function horaEnZona(iso: string, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', hour12: false }).format(new Date(iso));
  return Number(partes) % 24;
}

/** «HH:mm» de un instante ISO en la zona dada. */
export function horaMinutoEnZona(iso: string, zona: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(iso)
  );
}

/** Fecha «AAAA-MM-DD» de un instante ISO en la zona dada. */
export function fechaEnZona(iso: string | Date, zona: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: zona });
}

/** Suma días a una fecha «AAAA-MM-DD» (calendario, sin horas). */
export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

function aUtc(fecha: string): Date {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** «Viernes 28 de noviembre» de una fecha «AAAA-MM-DD». */
export function fechaLarga(fecha: string): string {
  const d = aUtc(fecha);
  return mayuscula(`${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`);
}

/** «3 dic» de una fecha «AAAA-MM-DD». */
export function diaCorto(fecha: string): string {
  const d = aUtc(fecha);
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()].slice(0, 3)}`;
}

/** «Lun 24» de una fecha «AAAA-MM-DD». */
export function diaSemanaCorto(fecha: string): string {
  const d = aUtc(fecha);
  return mayuscula(`${DIAS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()}`);
}

/** Iniciales de un nombre completo (máximo dos). */
export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

/** Diferencia (ms) entre la hora local de la zona y UTC en un instante dado. */
function desfaseMs(instante: Date, zona: string): number {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  }).formatToParts(instante);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)!.value);
  const local = Date.UTC(valor('year'), valor('month') - 1, valor('day'), valor('hour'), valor('minute'), valor('second'));
  return local - Math.floor(instante.getTime() / 1000) * 1000;
}

/** Instante en que son las `hora` («HH:mm») del día `fecha` («AAAA-MM-DD») en la zona dada. */
export function instanteEnZona(fecha: string, hora: string, zona: string): Date {
  const [a, m, d] = fecha.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  const aproximado = Date.UTC(a, m - 1, d, h, min);
  const primero = aproximado - desfaseMs(new Date(aproximado), zona);
  return new Date(aproximado - desfaseMs(new Date(primero), zona));
}

/** Lunes de la semana que contiene a `fecha` («AAAA-MM-DD»). */
export function lunesDe(fecha: string): string {
  const dia = aUtc(fecha).getUTCDay();
  return sumarDias(fecha, -((dia + 6) % 7));
}

/** «24 al 29 de noviembre» o «27 de noviembre al 2 de diciembre». */
export function rangoFechas(desde: string, hasta: string): string {
  const a = aUtc(desde);
  const b = aUtc(hasta);
  if (a.getUTCMonth() === b.getUTCMonth()) {
    return `${a.getUTCDate()} al ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]}`;
  }
  return `${a.getUTCDate()} de ${MESES[a.getUTCMonth()]} al ${b.getUTCDate()} de ${MESES[b.getUTCMonth()]}`;
}
