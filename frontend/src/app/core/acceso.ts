import { inject } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { SessionService } from './session.service';

export const AVISO_SIN_ACCESO = 'No tienes acceso a esa pantalla';

/**
 * Rechazo de una guarda de rol: quien ya tiene sesión vuelve a «Mi perfil» con un aviso breve. Solo lo llaman las
 * guardas que van después de sessionGuard, así que nunca se avisa a quien no tiene sesión ni tras un login normal.
 */
export function denegar(): UrlTree {
  inject(SessionService).mensaje.set(AVISO_SIN_ACCESO);
  return inject(Router).parseUrl('/mi-perfil');
}
