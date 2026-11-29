import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionService } from './session.service';

/**
 * Las pantallas de «Aún no estás afiliado» (/afiliacion) son solo para una sesión que todavía no tiene gimnasio activo.
 * Cualquier otro estado (activa, anónima…) vuelve a «/», donde los guards de siempre deciden el destino; así un
 * Administrador o un Entrenador nunca las ven. Va después de sessionGuard, que ya esperó a /api/me.
 */
export const sinGimnasioGuard: CanActivateFn = () =>
  inject(SessionService).estado() === 'sin-establecimiento' || inject(Router).parseUrl('/');
