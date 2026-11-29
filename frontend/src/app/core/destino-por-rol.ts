import { SessionService } from './session.service';

/** Pantalla de inicio según el rol de la sesión activa. */
export function destinoPorRol(sesion: SessionService): string {
  const roles = sesion.roles();
  if (sesion.esMaster() || roles.includes('admin')) return 'panel';
  // La rama del Cliente no se toca aquí: su aterrizaje lo decide NEX-155.
  if (roles.includes('client') && !roles.includes('trainer')) return 'inicio';
  if (roles.includes('trainer')) return 'mis-alumnos';
  if (roles.includes('staff')) return 'recepcion';
  return 'mi-perfil';
}
