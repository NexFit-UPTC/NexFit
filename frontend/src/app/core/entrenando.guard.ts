import { CanDeactivateFn } from '@angular/router';

/** Lo que la ruta «Entrenando» le pide a su pantalla antes de dejarla (el botón Atrás, el menú o un enlace). */
export interface ConSalidaProtegida {
  puedeSalir(): boolean | Promise<boolean>;
}

/**
 * Salir de «Entrenando» con series marcadas y sin guardar pregunta primero, sin importar cómo se salga
 * (botón «Salir», Atrás del navegador, menú lateral). Sin nada que perder, o con la sesión ya vencida, deja pasar.
 */
export const entrenandoGuard: CanDeactivateFn<ConSalidaProtegida> = (pantalla) => pantalla.puedeSalir();
