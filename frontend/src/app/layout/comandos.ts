import type { GrupoVisible } from './layout.component';

export interface Comando {
  titulo: string;
  detalle: string;
  ruta: string;
  queryParams?: Record<string, string>;
}

/** Coincidencia por texto sin distinguir acentos ni mayúsculas. */
function coincide(texto: string, consulta: string): boolean {
  const normalizar = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  return normalizar(texto).includes(normalizar(consulta));
}

/**
 * Comandos del buscador Ctrl+K (N3): solo navegaciones y acciones que ya
 * existen, según el rol. Las secciones llegan del menú visible (incluido
 * «Mi perfil»); el rol solo decide los comandos de acción y de búsqueda.
 * Primero las secciones que coinciden con lo escrito; después, las búsquedas
 * por nombre (cliente, ejercicio o equipo), que llevan a la pantalla con el
 * filtro aplicado.
 */
export function comandosParaGrupos(grupos: GrupoVisible[], roles: string[], consulta: string): Comando[] {
  const texto = consulta.trim();
  const secciones: Comando[] = [];
  for (const g of grupos) {
    for (const o of g.opciones) {
      secciones.push({ titulo: o.titulo, detalle: g.titulo, ruta: o.ruta });
    }
  }
  if (roles.includes('staff')) {
    secciones.push({ titulo: 'Registrar entrada', detalle: 'Recepción', ruta: '/recepcion' });
  }
  const visibles = texto ? secciones.filter((c) => coincide(c.titulo, texto) || coincide(c.detalle, texto)) : secciones;

  if (!texto) return visibles;

  const busquedas: Comando[] = [];
  if (roles.includes('staff')) {
    busquedas.push({
      titulo: `Buscar cliente «${texto}»`,
      detalle: 'Clientes',
      ruta: '/clientes',
      queryParams: { q: texto }
    });
  }
  if (roles.includes('trainer') || roles.includes('client')) {
    busquedas.push({
      titulo: `Buscar ejercicio «${texto}»`,
      detalle: 'Ejercicios',
      ruta: '/ejercicios',
      queryParams: { q: texto }
    });
  }
  if (roles.includes('admin') || roles.includes('staff')) {
    busquedas.push({
      titulo: `Buscar equipo «${texto}»`,
      detalle: 'Equipos',
      ruta: '/equipos',
      queryParams: { q: texto }
    });
  }
  return [...visibles, ...busquedas];
}
