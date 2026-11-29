import { Component, computed, effect, HostListener, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService, Establecimiento } from '../core/auth.service';
import { EquiposService } from '../core/equipos.service';
import { MembresiasService } from '../core/membresias.service';
import { SedesService } from '../core/sedes.service';
import { SessionService } from '../core/session.service';
import { contarFueraDeServicio, DIAS_POR_VENCER } from './contadores';
import { MarcaComponent } from './marca.component';
import { MigajasComponent } from './migajas.component';
import { PaletaComandosComponent } from './paleta-comandos.component';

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
      { ruta: '/ejercicios', titulo: 'Ejercicios' }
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
      // N5 (muestra): el Cliente consulta el catálogo de ejercicios (CATALOGO_EJERCICIOS, CONSULTAR, sin máquinas: EQUIPO no admite CLIENT).
      { ruta: '/ejercicios', titulo: 'Explorar' }
    ]
  }
];

export interface GrupoVisible {
  titulo: string;
  opciones: Opcion[];
  esConfiguracion: boolean;
  /** Grupo fijo con «Mi perfil»: va al final del menú de todos los roles y nunca lleva rótulo. */
  esCuenta?: boolean;
}

export const MI_PERFIL: Opcion = { ruta: '/mi-perfil', titulo: 'Mi perfil' };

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
  if (salida.length) salida.push({ titulo: 'Cuenta', opciones: [MI_PERFIL], esConfiguracion: false, esCuenta: true });
  return salida;
}

/** Íconos del menú: trazos SVG en línea (24×24), sin librería. */
const ICONOS: Record<string, string[]> = {
  '/panel': ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'],
  '/mi-perfil': ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  '/inicio': ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  '/afiliacion': ['M3 11l9-8 9 8', 'M5 10v10h14V10', 'M10 20v-6h4v6'],
  '/afiliacion/perfil': ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  '/rutinas': ['M9 3h6v4H9z', 'M7 5H5v16h14V5h-2', 'M9 12h6', 'M9 16h6'],
  '/clases': ['M3 5h18v16H3z', 'M3 10h18', 'M8 3v4', 'M16 3v4'],
  '/clases-reservas': ['M3 5h18v16H3z', 'M3 10h18', 'M8 3v4', 'M16 3v4'],
  '/progreso': ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'],
  '/mis-alumnos': ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M22 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
  '/personal': ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M22 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
  '/clientes': ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M22 21v-2a4 4 0 0 0-3-3.9', 'M16 3.1a4 4 0 0 1 0 7.8'],
  '/ejercicios': ['M6 7v10', 'M18 7v10', 'M3 10v4', 'M21 10v4', 'M6 12h12'],
  '/recepcion': ['M15 3h4v18h-4', 'M10 17l5-5-5-5', 'M15 12H3'],
  '/membresias': ['M2 5h20v14H2z', 'M2 10h20'],
  '/equipos': ['M3 7V3h4', 'M17 3h4v4', 'M21 17v4h-4', 'M7 21H3v-4', 'M7 12h10'],
  '/planes': ['M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z', 'M12 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
  '/establecimientos': ['M4 21V3h10v18', 'M14 9h6v12', 'M8 7h2', 'M8 11h2', 'M8 15h2', 'M2 21h20'],
  '/eps': ['M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z'],
  '/auditoria': ['M6 3h9l4 4v14H6z', 'M14 3v5h5', 'M9 13h6', 'M9 17h6'],
  '/apariencia': ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v2', 'M12 20v2', 'M2 12h2', 'M20 12h2', 'M5 5l1.5 1.5', 'M17.5 17.5L19 19', 'M19 5l-1.5 1.5', 'M6.5 17.5L5 19']
};
const ICONO_SALIR = ['M9 3H5v18h4', 'M16 17l5-5-5-5', 'M21 12H9'];
const CLAVE_MENU = 'nexfit.menu-contraido';

function leerContraido(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(CLAVE_MENU) === '1';
  } catch {
    return false;
  }
}

/** Cliente que aún no pertenece a ningún gimnasio (NEX-155): el API solo le deja ver su cuenta. */
export function menuSinGimnasio(): GrupoVisible[] {
  return [
    {
      titulo: 'Cliente',
      opciones: [
        { ruta: '/afiliacion', titulo: 'Inicio' },
        { ruta: '/afiliacion/perfil', titulo: 'Mi perfil' }
      ],
      esConfiguracion: false
    }
  ];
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
  imports: [RouterLink, RouterLinkActive, RouterOutlet, FormsModule, MarcaComponent, MigajasComponent, PaletaComandosComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
  host: { '[class.contraido]': 'contraido()', '[class.cajon-abierto]': 'cajonAbierto()' }
})
export class LayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly sedesApi = inject(SedesService);
  private readonly equiposApi = inject(EquiposService);
  private readonly membresiasApi = inject(MembresiasService);
  protected readonly sesion = inject(SessionService);
  private readonly paletaRef = viewChild(PaletaComandosComponent);

  /** Sin gimnasio activo la sesión no trae roles: el menú es el del Cliente sin afiliación. */
  private readonly sinGimnasio = computed(() => this.sesion.estado() === 'sin-establecimiento' && this.sesion.roles().length === 0);
  protected readonly grupos = computed(() => (this.sinGimnasio() ? menuSinGimnasio() : menuParaRoles(this.sesion.roles())));
  /** Con más de un rol cada grupo lleva su rótulo; con uno solo la lista sale plana, como el mockup. */
  protected readonly conRotulos = computed(() => this.grupos().filter((g) => !g.esConfiguracion && !g.esCuenta).length > 1);

  /** Menú lateral contraído a íconos; el estado se recuerda en el navegador. */
  protected readonly contraido = signal(leerContraido());
  protected readonly iconoSalir = ICONO_SALIR;

  protected icono(ruta: string): string[] {
    return ICONOS[ruta] ?? ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'];
  }

  protected alternarMenu(): void {
    const valor = !this.contraido();
    this.contraido.set(valor);
    try {
      localStorage.setItem(CLAVE_MENU, valor ? '1' : '0');
    } catch {
      // Sin almacenamiento: el estado vale solo para esta visita.
    }
  }

  protected readonly etiquetaRol = computed(() =>
    this.sinGimnasio()
      ? 'Cliente · sin gimnasio'
      : this.sesion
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

  /** Contadores vivos del menú (N4): null mientras cargan o si el API falla (sin contador, sin error). */
  protected readonly fueraDeServicio = signal<number | null>(null);
  protected readonly porVencer = signal<number | null>(null);

  /** Cajón deslizable en teléfono (N7) y menú del selector de establecimiento (N2). */
  protected readonly cajonAbierto = signal(false);
  protected readonly menuGimnasioAbierto = signal(false);
  protected readonly iconoLupa = ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'];
  protected readonly iconoReproducir = ['M6 4l14 8-14 8V4z'];
  /** Barra inferior de 5 destinos, solo para el Cliente con gimnasio (N7). */
  protected readonly barraInferior = computed(() => !this.sinGimnasio() && this.sesion.roles().includes('client'));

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
    // Contadores vivos (N4): solo donde un endpoint de lista ya existente da los datos.
    // Equipos fuera de servicio (lista sin paginar) y membresías por vencer en 7 días
    // (filtro expiringInDays del API). «Alumnos de hoy» no tiene fuente: Clases devuelve
    // páginas sin agregado, así que no se cuenta.
    effect(() => {
      const roles = this.sesion.roles();
      const activo = this.sesion.estado() === 'activa' && this.sesion.establecimiento() !== null;
      if (!activo || (!roles.includes('admin') && !roles.includes('staff'))) return;
      this.equiposApi.listar().subscribe({
        next: (lista) => this.fueraDeServicio.set(contarFueraDeServicio(lista)),
        error: () => this.fueraDeServicio.set(null)
      });
      this.membresiasApi.listar({ expiringInDays: DIAS_POR_VENCER }).subscribe({
        next: (lista) => this.porVencer.set(lista.length),
        error: () => this.porVencer.set(null)
      });
    });
  }

  @HostListener('document:click', ['$event'])
  protected clicFuera(evento: MouseEvent): void {
    const destino = evento.target as HTMLElement;
    if (this.menuGimnasioAbierto() && !destino.closest('.gimnasio-menu')) {
      this.menuGimnasioAbierto.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  protected alEscape(): void {
    this.menuGimnasioAbierto.set(false);
    this.cajonAbierto.set(false);
  }

  protected abrirPaleta(): void {
    this.paletaRef()?.abrir();
  }

  protected alternarCajon(): void {
    this.cajonAbierto.set(!this.cajonAbierto());
  }

  protected cerrarCajon(): void {
    this.cajonAbierto.set(false);
  }

  protected alternarMenuGimnasio(): void {
    this.menuGimnasioAbierto.set(!this.menuGimnasioAbierto());
  }

  protected async elegirEstablecimiento(organizationId: number): Promise<void> {
    this.menuGimnasioAbierto.set(false);
    await this.cambiarEstablecimiento(organizationId);
  }

  /** Contador vivo de una ruta del menú, o null si no le corresponde ninguno. */
  protected contador(ruta: string): number | null {
    if (ruta === '/equipos') return this.fueraDeServicio();
    if (ruta === '/membresias') return this.porVencer();
    return null;
  }

  protected etiquetaContador(ruta: string, valor: number | null): string {
    if (valor === null) return '';
    if (ruta === '/equipos') return `${valor} ${valor === 1 ? 'equipo fuera de servicio' : 'equipos fuera de servicio'}`;
    return `${valor} ${valor === 1 ? 'membresía por vencer en 7 días' : 'membresías por vencer en 7 días'}`;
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
