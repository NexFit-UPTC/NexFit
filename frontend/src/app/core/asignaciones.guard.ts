import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';
import { denegar } from './acceso';
import { SessionService } from './session.service';

/** Asignar alumnos es del Administrador y el Staff; va después de sessionGuard (en el padre). */
export const asignacionesGuard: CanActivateFn = () => {
  const roles = inject(SessionService).roles();
  return roles.includes('admin') || roles.includes('staff') || denegar();
};

/** «Mis alumnos» es solo del Entrenador. */
export const entrenadorGuard: CanActivateFn = () =>
  inject(SessionService).roles().includes('trainer') || denegar();

/** Las rutinas son del Entrenador (arma) y del Cliente (consulta). */
export const rutinasGuard: CanActivateFn = () => {
  const roles = inject(SessionService).roles();
  return roles.includes('trainer') || roles.includes('client') || denegar();
};

/** «Mi progreso» y «Mi peso» son solo del Cliente (ENTRENAMIENTOS). */
export const clienteGuard: CanActivateFn = () =>
  inject(SessionService).roles().includes('client') || denegar();

/** «Auditoría» es del Administrador y del Master. */
export const auditoriaGuard: CanActivateFn = () => {
  const sesion = inject(SessionService);
  return sesion.esMaster() || sesion.roles().includes('admin') || denegar();
};

/** «Clases» es de los roles de un gimnasio; el Master no tiene gimnasio activo. */
export const clasesGuard: CanActivateFn = () => {
  const roles = inject(SessionService).roles();
  return ['admin', 'staff', 'trainer', 'client'].some((r) => roles.includes(r)) || denegar();
};

/** Rutas sin pantalla propia (p. ej. /admin, /master): con sesión se avisa y se vuelve a «Mi perfil». */
export const rutaAjenaGuard: CanActivateFn = () => denegar();
