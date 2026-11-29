import type { Equipo } from '../core/equipos.service';

/** Días de antelación del contador «por vencer»: el filtro que ya ofrece el API de membresías. */
export const DIAS_POR_VENCER = 7;

/** Equipos fuera de servicio: se cuentan en el cliente sobre la lista sin paginar del API. */
export function contarFueraDeServicio(equipos: Equipo[]): number {
  return equipos.filter((e) => e.status === 'out_of_service').length;
}
