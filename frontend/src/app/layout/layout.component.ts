import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, Establecimiento } from '../core/auth.service';
import { SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';
import { MarcaComponent } from './marca.component';

interface Opcion {
  ruta: string;
  titulo: string;
}

interface Grupo {
  rol: string;
  titulo: string;
  opciones: Opcion[];
  /** Subgrupo con rótulo propio (p. ej. «Configuración» del Administrador). */
  configuracion?: Opcion[];
}

/**
 * Menú por rol según los mockups definitivos (07 a 13, 16, 18 y 23). Las rutas que ya no aparecen siguen
 * existiendo; aquí solo se decide qué ofrece el menú. Las opciones marcadas «NEX-152/153» apuntan a la ruta
 * existente más cercana hasta que se rediseñe su pantalla.
 */
export const GRUPOS: Grupo[] = [
  {
    rol: 'master',
    titulo: 'Master',
    opciones: [
      { ruta: '/panel', titulo: 'Plataforma' },
      { ruta: '/establecimientos', titulo: 'Gimnasios' },
      { ruta: '/eps', titulo: 'Catálogo de EPS' },
      { ruta: '/auditoria', titulo: 'Auditoría' }
    ]
  },
  {
    rol: 'admin',
    titulo: 'Administrador',
    opciones: [
      { ruta: '/panel', titulo: 'Panel' },
      { ruta: '/personal', titulo: 'Personal y roles' },
      { ruta: '/clases', titulo: 'Clases y horarios' },
      { ruta: '/equipos', titulo: 'Equipos' },
      { ruta: '/membresias', titulo: 'Membresías y pagos' },
      { ruta: '/planes', titulo: 'Planes y sedes' } // una sola pantalla; /sedes redirige aquí (NEX-153)
    ],
    configuracion: [
      { ruta: '/auditoria', titulo: 'Auditoría' },
      { ruta: '/apariencia', titulo: 'Apariencia' }
    ]
  },
  {
    rol: 'staff',
    titulo: 'Recepción',
    opciones: [
      { ruta: '/recepcion', titulo: 'Recepción' },
      { ruta: '/clientes', titulo: 'Clientes' },
      { ruta: '/membresias', titulo: 'Membresías y pagos' }, // NEX-153: se une con /pagos (lo usa también el Administrador)
      { ruta: '/clases', titulo: 'Clases y reservas' },
      { ruta: '/equipos', titulo: 'Equipos' }
    ]
  },
  {
    rol: 'trainer',
    titulo: 'Entrenador',
    opciones: [
      { ruta: '/mis-alumnos', titulo: 'Mis alumnos' },
      { ruta: '/rutinas', titulo: 'Rutinas' },
      { ruta: '/clases', titulo: 'Mis clases' },
      { ruta: '/ejercicios', titulo: 'Ejercicios' },
      { ruta: '/mi-perfil', titulo: 'Perfil' }
    ]
  },
  {
    rol: 'client',
    titulo: 'Cliente',
    opciones: [
      { ruta: '/inicio', titulo: 'Inicio' },
      { ruta: '/rutinas', titulo: 'Rutinas' },
      { ruta: '/clases-reservas', titulo: 'Clases y reservas' },
      { ruta: '/progreso', titulo: 'Mi progreso' },
      { ruta: '/mi-perfil', titulo: 'Perfil' }
    ]
  }
];

export interface GrupoVisible {
  titulo: string;
  opciones: Opcion[];
  esConfiguracion: boolean;
}

/** Arma el menú de una persona con uno o varios roles: un grupo por rol, sin repetir rutas. */
export function menuParaRoles(roles: string[]): GrupoVisible[] {
  const vistas = new Set<string>();
  const sinRepetir = (lista: Opcion[]) =>
    lista.filter((o) => {
      if (vistas.has(o.ruta)) return false;
      vistas.add(o.ruta);
      return true;
    });
  const salida: GrupoVisible[] = [];
  for (const g of GRUPOS.filter((x) => roles.includes(x.rol))) {
    const opciones = sinRepetir(g.opciones);
    if (opciones.length) salida.push({ titulo: g.titulo, opciones, esConfiguracion: false });
    const conf = sinRepetir(g.configuracion ?? []);
    if (conf.length) salida.push({ titulo: 'Configuración', opciones: conf, esConfiguracion: true });
  }
  return salida;
}

const ETIQUETAS_ROL: Record<string, string> = {
  master: 'Master',
  admin: 'Administrador',
  staff: 'Recepción',
  trainer: 'Entrenador',
  client: 'Cliente'
};

@Component({
  selector: 'app-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, FormsModule, MarcaComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css'
})
export class LayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly sedesApi = inject(SedesService);
  protected readonly sesion = inject(SessionService);

  protected readonly grupos = computed(() => menuParaRoles(this.sesion.roles()));
  /** Con más de un rol cada grupo lleva su rótulo; con uno solo la lista sale plana, como el mockup. */
  protected readonly conRotulos = computed(() => this.grupos().filter((g) => !g.esConfiguracion).length > 1);

  protected readonly etiquetaRol = computed(() =>
    this.sesion
      .roles()
      .map((r) => ETIQUETAS_ROL[r] ?? r)
      .join(' · ')
  );
  protected readonly iniciales = computed(() => {
    const u = this.sesion.usuario();
    return u ? `${u.firstName.charAt(0)}${u.lastName.charAt(0)}`.toUpperCase() : '';
  });

  // Lista de establecimientos propios (GIN-13): solo tiene sentido mostrar el selector con más de uno.
  protected readonly establecimientos = signal<Establecimiento[]>([]);
  protected readonly cambiando = signal(false);
  /** «Sede · ciudad» solo si el gimnasio tiene una única sede activa (la sesión no conoce una sede). */
  protected readonly sede = signal<string | null>(null);

  constructor() {
    effect(() => {
      const activo = this.sesion.establecimiento();
      if (activo && this.sesion.estado() === 'activa') {
        this.auth.listarEstablecimientos().then(
          (lista) => this.establecimientos.set(lista.length > 1 ? lista : []),
          () => this.establecimientos.set([])
        );
        // Master no tiene gimnasio activo; los demás roles pueden consultar /branches.
        this.sedesApi.listar().subscribe({
          next: (sedes) => {
            const activas = sedes.filter((s) => s.active);
            this.sede.set(activas.length === 1 ? `${activas[0].name} · ${activas[0].city}` : null);
          },
          error: () => this.sede.set(null)
        });
      } else {
        this.establecimientos.set([]);
        this.sede.set(null);
      }
    });
  }

  protected async cambiarEstablecimiento(organizationId: number): Promise<void> {
    const actual = this.sesion.establecimiento()?.organizationId;
    if (organizationId === actual || this.cambiando()) return;
    this.cambiando.set(true);
    try {
      const entro = await this.auth.elegirEstablecimiento(organizationId);
      if (!entro) {
        this.sesion.mensaje.set('No se pudo cambiar de establecimiento. Inténtalo de nuevo.');
      }
    } catch {
      this.sesion.mensaje.set('No se pudo cambiar de establecimiento. Inténtalo de nuevo.');
    } finally {
      this.cambiando.set(false);
    }
  }

  protected cerrarSesion(): void {
    this.auth.cerrarSesion();
  }
}
