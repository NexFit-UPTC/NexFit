import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { borrarGimnasio } from './gimnasio-preseleccionado';
import { SessionService } from './session.service';

export interface Establecimiento {
  organizationId: number;
  name: string;
  roles: string[];
}

interface RespuestaLogin {
  userId: number;
  mustChangePassword: boolean;
  establishments: Establecimiento[];
}

export interface DatosRegistro {
  documentType: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  email: string;
  password: string;
}

/** GET /api/auth/google-registration: el correo que Google verificó, su nombre y apellido (pueden venir vacíos) y la política vigente (NEX-148, NEX-149). */
export interface RegistroGooglePendiente {
  email: string;
  firstName: string;
  lastName: string;
  policy: { version: string; effectiveDate: string; privacyText: string };
}

/** Cuerpo de POST /api/auth/google-registration: sin correo (sale de la sesión) ni contraseña. */
export interface DatosRegistroGoogle {
  documentType: string;
  documentNumber: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  acceptPolicy: boolean;
}

/**
 * Operaciones de /api/auth (US-01, US-02, US-05) y la navegación que sigue a cada una.
 * Los errores HTTP se propagan a quien llama para que cada pantalla muestre su mensaje;
 * el interceptor de errores ya se encarga de los 401/403 de las demás rutas.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sesion = inject(SessionService);

  /** POST /api/auth/login. La cookie XSRF la pide el csrfInterceptor si todavía no existe. */
  async iniciarSesion(email: string, password: string): Promise<void> {
    const r = await firstValueFrom(
      this.http.post<RespuestaLogin>('/api/auth/login', { email: email.trim(), password })
    );
    this.sesion.mensaje.set(null);
    if (r.mustChangePassword) {
      // Mientras la temporal siga pendiente, el servidor solo deja cambiarla o cerrar sesión.
      this.sesion.estado.set('cambiar-contrasena');
      await this.router.navigateByUrl('/cambiar-contrasena');
    } else if (r.establishments.length > 1) {
      // Con varios establecimientos el servidor no elige ninguno: lo elige la persona.
      this.sesion.estado.set('sin-establecimiento');
      await this.router.navigateByUrl('/establecimiento');
    } else {
      // Con uno solo el servidor ya lo dejó activo; el Master entra sin establecimiento (D-13).
      await this.entrar();
    }
  }

  /** POST /api/auth/register: crea solo la cuenta (201 {userId}); no abre sesión. La contraseña va tal cual, sin recortar. */
  async registrar(datos: DatosRegistro): Promise<void> {
    await firstValueFrom(this.http.post<{ userId: number }>('/api/auth/register', datos));
  }

  /** GET /api/auth/google-registration: 404 si no hay registro con Google pendiente (o venció, 30 min). */
  leerRegistroGoogle(): Promise<RegistroGooglePendiente> {
    return firstValueFrom(this.http.get<RegistroGooglePendiente>('/api/auth/google-registration'));
  }

  /**
   * POST /api/auth/google-registration: crea la cuenta Cliente y el servidor abre la sesión (201), así que
   * sigue lo mismo que tras cualquier ingreso: /me decide el destino (un Cliente sin gimnasio va a elegirlo,
   * con el gimnasio preseleccionado si lo hay).
   */
  async registrarConGoogle(datos: DatosRegistroGoogle): Promise<void> {
    await firstValueFrom(this.http.post<{ userId: number }>('/api/auth/google-registration', datos));
    await this.entrar();
  }

  /** POST /api/auth/password: contraseña temporal o voluntaria (mínimo 10 caracteres en el servidor). */
  /** Con redirigir=false (cambio voluntario desde el Perfil) la persona se queda en la pantalla. */
  async cambiarContrasena(actual: string, nueva: string, redirigir = true): Promise<void> {
    await firstValueFrom(
      this.http.post<void>('/api/auth/password', { currentPassword: actual, newPassword: nueva })
    );
    if (!redirigir) return;
    // El servidor ya quitó la marca de cambio pendiente: /me decide el siguiente paso
    // (entrar, o elegir establecimiento si hay varios).
    await this.entrar();
  }

  /** GET /api/auth/establishments: dónde puede operar la persona, con sus roles. */
  listarEstablecimientos(): Promise<Establecimiento[]> {
    return firstValueFrom(this.http.get<Establecimiento[]>('/api/auth/establishments'));
  }

  /** POST /api/auth/establishment. Devuelve false si, aun elegido, el establecimiento no deja operar. */
  async elegirEstablecimiento(organizationId: number): Promise<boolean> {
    borrarGimnasio();
    await firstValueFrom(this.http.post<void>('/api/auth/establishment', { organizationId }));
    await this.sesion.cargar();
    if (this.sesion.estado() !== 'activa') {
      return false;
    }
    await this.router.navigateByUrl('/');
    return true;
  }

  /** POST /api/auth/logout. Aunque falle, la sesión local se descarta y se vuelve al login. */
  async cerrarSesion(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<void>('/api/auth/logout', {}));
    } catch {
      // 401: la sesión ya había terminado en el servidor.
    }
    borrarGimnasio();
    this.sesion.limpiar();
    this.sesion.mensaje.set(null);
    this.sesion.estado.set('anonimo');
    await this.router.navigateByUrl('/login');
  }

  /** Recarga /me y deja que los guards lleven a la persona a donde corresponda. */
  private async entrar(): Promise<void> {
    await this.sesion.cargar();
    // Sesión activa por entrada directa: ya no hay nada que preseleccionar.
    if (this.sesion.estado() === 'activa') borrarGimnasio();
    await this.router.navigateByUrl('/');
  }
}
