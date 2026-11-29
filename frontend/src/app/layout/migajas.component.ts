import { Component, computed, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { toSignal } from '@angular/core/rxjs-interop';

export interface Miga {
  etiqueta: string;
  ruta: string | null;
}

/** Etiquetas de las secciones, en el mismo vocabulario del menú por rol. */
const ETIQUETAS: Record<string, string> = {
  '/panel': 'Panel',
  '/mi-perfil': 'Mi perfil',
  '/apariencia': 'Apariencia',
  '/establecimientos': 'Gimnasios',
  '/eps': 'Catálogo de EPS',
  '/administrador': 'Administrador',
  '/auditoria': 'Auditoría',
  '/personal': 'Personal y roles',
  '/planes': 'Planes y sedes',
  '/recepcion': 'Recepción',
  '/clientes': 'Clientes',
  '/membresias': 'Membresías y pagos',
  '/pagos': 'Pagos',
  '/clases': 'Clases',
  '/equipos': 'Equipos',
  '/alumnos': 'Alumnos de los entrenadores',
  '/mis-alumnos': 'Mis alumnos',
  '/rutinas': 'Rutinas',
  '/inicio': 'Inicio',
  '/progreso': 'Mi progreso',
  '/clases-reservas': 'Clases y reservas',
  '/reservas': 'Reservas',
  '/asistencia': 'Asistencia',
  '/afiliacion': 'Inicio',
  '/establecimiento': 'Establecimiento'
};

/** Rótulo de una ruta hoja con parámetro (p. ej. la ficha de un alumno o el modo enfoque). */
function etiquetaHoja(segmentos: string[]): string | null {
  const ultimo = segmentos[segmentos.length - 1];
  if (ultimo === 'entrenar') return 'Entrenar';
  if (ultimo === 'editar') return 'Editar rutina';
  if (ultimo === 'nueva') return 'Nueva rutina';
  if (/^\d+$/.test(ultimo) && segmentos[segmentos.length - 2] === 'mis-alumnos') return 'Ficha del alumno';
  if (/^\d+$/.test(ultimo) && segmentos[segmentos.length - 2] === 'gimnasios') return 'Gimnasio';
  return null;
}

/**
 * Migas de una URL: la raíz («Inicio») más una miga por sección conocida.
 * Los segmentos numéricos no llevan miga propia: la hoja con nombre los cubre.
 * Sin sección conocida, devuelve solo la raíz.
 */
export function migajasPara(url: string): Miga[] {
  const limpia = url.split(/[?#]/)[0];
  const segmentos = limpia.split('/').filter(Boolean);
  const migas: Miga[] = [{ etiqueta: 'Inicio', ruta: '/' }];
  let acumulado = '';
  for (const segmento of segmentos) {
    acumulado += `/${segmento}`;
    const etiqueta = ETIQUETAS[acumulado];
    if (etiqueta) {
      migas.push({ etiqueta, ruta: acumulado });
    }
  }
  const hoja = etiquetaHoja(segmentos);
  if (hoja && migas[migas.length - 1].etiqueta !== hoja) {
    migas.push({ etiqueta: hoja, ruta: null });
  }
  return migas;
}

/**
 * Migas de pan de la cabecera de contenido (N6): muestran dónde está la persona
 * sin duplicar el título de la pantalla (cada pantalla conserva su propio h1).
 */
@Component({
  selector: 'app-migajas',
  imports: [RouterLink],
  template: `
    <nav class="migajas" aria-label="Migas de pan">
      <ol>
        @for (m of migas(); track m.etiqueta; let ultimo = $last) {
          <li>
            @if (m.ruta !== null && !ultimo) {
              <a [routerLink]="m.ruta">{{ m.etiqueta }}</a>
            } @else {
              <span [attr.aria-current]="ultimo ? 'page' : null">{{ m.etiqueta }}</span>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: `
    .migajas {
      margin-bottom: var(--espacio-3);
    }
    .migajas ol {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espacio-1);
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.8125rem;
      color: var(--texto-suave);
    }
    .migajas li {
      display: flex;
      gap: var(--espacio-1);
      align-items: center;
    }
    .migajas li + li::before {
      content: '/';
      color: var(--borde);
    }
    .migajas a {
      color: var(--texto-suave);
    }
    .migajas [aria-current='page'] {
      font-weight: 600;
      color: var(--texto);
    }
  `
})
export class MigajasComponent {
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.url)
    ),
    { initialValue: this.router.url }
  );
  protected readonly migas = computed(() => migajasPara(this.url()));
}
