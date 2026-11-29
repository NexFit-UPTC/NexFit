import { Component } from '@angular/core';
import { CambiarContrasenaComponent } from './cambiar-contrasena.component';

/**
 * Mi perfil del Cliente sin gimnasio. El API no le deja consultar ni editar su perfil sin un gimnasio activo
 * (GET y PATCH /me responden 403 ESTABLISHMENT_REQUIRED; la EPS y los contactos de emergencia viven en la afiliación),
 * así que solo ofrece lo que sí permite: cambiar la contraseña.
 */
@Component({
  selector: 'app-perfil-sin-gimnasio',
  imports: [CambiarContrasenaComponent],
  styles: `
    .tarjeta {
      display: grid;
      gap: var(--espacio-2);
    }
    .tarjeta h2,
    .tarjeta p {
      margin: 0;
    }
  `,
  template: `
    <section class="nf-pagina">
      <div class="nf-cabecera">
        <h1>Mi perfil</h1>
      </div>

      <section class="nf-tarjeta tarjeta" aria-labelledby="t-estado">
        <h2 id="t-estado">Tu estado</h2>
        <p>Todavía no tienes afiliación a ningún gimnasio. Cuando recepción te afilie, aquí verás tus datos de salud y de contacto.</p>
      </section>

      <section class="nf-tarjeta tarjeta" aria-labelledby="t-salud">
        <h2 id="t-salud">EPS y contacto de emergencia</h2>
        <p>Se completan dentro de cada gimnasio. Cuando te afilien en recepción podrás llenarlos aquí, en Mi perfil.</p>
      </section>

      <section class="nf-tarjeta" aria-labelledby="t-clave">
        <h2 id="t-clave">Cambiar contraseña</h2>
        <app-cambiar-contrasena [embebido]="true" />
      </section>
    </section>
  `
})
export class PerfilSinGimnasioComponent {}
