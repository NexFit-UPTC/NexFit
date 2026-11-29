import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { adminGuard } from './core/admin.guard';
import { gestionGuard } from './core/personal-gestion.guard';
import { asignacionesGuard, auditoriaGuard, clasesGuard, clienteGuard, entrenadorGuard, rutaAjenaGuard, rutinasGuard } from './core/asignaciones.guard';
import { destinoPorRol } from './core/destino-por-rol';
import { entrenandoGuard } from './core/entrenando.guard';
import { inicioGuard } from './core/inicio.guard';
import { equiposGuard } from './core/equipos.guard';
import { panelGuard } from './core/panel.guard';
import { SessionService } from './core/session.service';
import { masterGuard } from './core/master.guard';
import { sessionGuard } from './core/session.guard';
import { sinGimnasioGuard } from './core/sin-gimnasio.guard';
import { staffGuard } from './core/staff.guard';
import { LayoutComponent } from './layout/layout.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./pages/inicio-publico.component').then((m) => m.InicioPublicoComponent), canActivate: [inicioGuard], data: { public: true } },
  { path: 'gimnasios/:id', loadComponent: () => import('./pages/gimnasio-detalle.component').then((m) => m.GimnasioDetalleComponent), canActivate: [sessionGuard], data: { public: true } },
  { path: 'login', loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent), canActivate: [sessionGuard], data: { public: true } },
  { path: 'registro', loadComponent: () => import('./pages/registro.component').then((m) => m.RegistroComponent), canActivate: [inicioGuard], data: { public: true } },
  { path: 'completar-registro', loadComponent: () => import('./pages/completar-registro.component').then((m) => m.CompletarRegistroComponent), canActivate: [inicioGuard], data: { public: true } },
  { path: 'establecimiento', loadComponent: () => import('./pages/establecimiento.component').then((m) => m.EstablecimientoComponent), canActivate: [sessionGuard], data: { sinEstablecimiento: true } },
  { path: 'cambiar-contrasena', loadComponent: () => import('./pages/cambiar-contrasena.component').then((m) => m.CambiarContrasenaComponent), canActivate: [sessionGuard], data: { sinEstablecimiento: true } },
  // Cliente sin gimnasio (NEX-155): mismo layout, menú propio y solo para una sesión sin establecimiento activo.
  {
    path: '',
    component: LayoutComponent,
    canActivate: [sessionGuard],
    data: { sinEstablecimiento: true },
    children: [
      { path: 'afiliacion', loadComponent: () => import('./pages/inicio-sin-gimnasio.component').then((m) => m.InicioSinGimnasioComponent), canActivate: [sinGimnasioGuard] },
      { path: 'afiliacion/perfil', loadComponent: () => import('./pages/perfil-sin-gimnasio.component').then((m) => m.PerfilSinGimnasioComponent), canActivate: [sinGimnasioGuard] }
    ]
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [sessionGuard],
    children: [
      { path: 'panel', loadComponent: () => import('./pages/panel.component').then((m) => m.PanelComponent), canActivate: [panelGuard] },
      { path: 'mi-perfil', loadComponent: () => import('./pages/mi-perfil.component').then((m) => m.MiPerfilComponent) },
      { path: 'apariencia', loadComponent: () => import('./pages/apariencia.component').then((m) => m.AparienciaComponent) },
      { path: 'establecimientos', loadComponent: () => import('./pages/establecimientos.component').then((m) => m.EstablecimientosComponent), canActivate: [masterGuard] },
      { path: 'eps', loadComponent: () => import('./pages/eps.component').then((m) => m.EpsComponent), canActivate: [masterGuard] },
      { path: 'administrador', loadComponent: () => import('./pages/administrador.component').then((m) => m.AdministradorComponent), canActivate: [masterGuard] },
      { path: 'auditoria', loadComponent: () => import('./pages/auditoria.component').then((m) => m.AuditoriaComponent), canActivate: [auditoriaGuard] },
      // «Planes y sedes» es una sola pantalla (mockup 22): la URL vieja redirige.
      { path: 'sedes', redirectTo: 'planes', pathMatch: 'full' },
      { path: 'personal', loadComponent: () => import('./pages/personal.component').then((m) => m.PersonalComponent), canActivate: [adminGuard] },
      { path: 'planes', loadComponent: () => import('./pages/planes.component').then((m) => m.PlanesComponent), canActivate: [adminGuard] },
      { path: 'recepcion', loadComponent: () => import('./pages/recepcion.component').then((m) => m.RecepcionComponent), canActivate: [staffGuard] },
      { path: 'clientes', loadComponent: () => import('./pages/clientes.component').then((m) => m.ClientesComponent), canActivate: [staffGuard] },
      { path: 'membresias', loadComponent: () => import('./pages/membresias.component').then((m) => m.MembresiasComponent), canActivate: [gestionGuard] },
      { path: 'pagos', loadComponent: () => import('./pages/pagos.component').then((m) => m.PagosComponent) },
      { path: 'clases', loadComponent: () => import('./pages/clases.component').then((m) => m.ClasesComponent), canActivate: [clasesGuard] },
      { path: 'equipos', loadComponent: () => import('./pages/equipos.component').then((m) => m.EquiposComponent), canActivate: [equiposGuard] },
      { path: 'alumnos', loadComponent: () => import('./pages/asignaciones.component').then((m) => m.AsignacionesComponent), canActivate: [asignacionesGuard] },
      { path: 'mis-alumnos', loadComponent: () => import('./pages/mis-alumnos.component').then((m) => m.MisAlumnosComponent), canActivate: [entrenadorGuard] },
      { path: 'mis-alumnos/:id', loadComponent: () => import('./pages/ficha-alumno.component').then((m) => m.FichaAlumnoComponent), canActivate: [entrenadorGuard] },
      // «nueva» se declara antes que «:id/editar» para que nunca se lea como un id.
      { path: 'rutinas/nueva', loadComponent: () => import('./pages/rutina-editor.component').then((m) => m.RutinaEditorComponent), canActivate: [entrenadorGuard] },
      { path: 'rutinas/:id/editar', loadComponent: () => import('./pages/rutina-editor.component').then((m) => m.RutinaEditorComponent), canActivate: [entrenadorGuard] },
      { path: 'rutinas', loadComponent: () => import('./pages/rutinas.component').then((m) => m.RutinasComponent), canActivate: [rutinasGuard] },
      { path: 'inicio', loadComponent: () => import('./pages/inicio.component').then((m) => m.InicioComponent), canActivate: [clienteGuard] },
      { path: 'progreso', loadComponent: () => import('./pages/progreso.component').then((m) => m.ProgresoComponent), canActivate: [clienteGuard] },
      // «Mi peso» ahora vive dentro de «Mi progreso» (mockup 11).
      { path: 'peso', redirectTo: 'progreso', pathMatch: 'full' },
      { path: 'rutinas/:id/entrenar', loadComponent: () => import('./pages/entrenar.component').then((m) => m.EntrenarComponent), canActivate: [clienteGuard], canDeactivate: [entrenandoGuard] },
      { path: 'clases-reservas', loadComponent: () => import('./pages/clases-reservas.component').then((m) => m.ClasesReservasComponent), canActivate: [clienteGuard] },
      { path: 'ejercicios', loadComponent: () => import('./pages/ejercicios.component').then((m) => m.EjerciciosComponent) },
      { path: 'reservas', loadComponent: () => import('./pages/reservas.component').then((m) => m.ReservasComponent) },
      { path: 'asistencia', loadComponent: () => import('./pages/asistencia.component').then((m) => m.AsistenciaComponent) },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => destinoPorRol(inject(SessionService))
      }
    ]
  },
  // /admin y /master no son pantallas: sin sesión llevan a /login (sessionGuard); con sesión, aviso y «Mi perfil».
  { path: 'admin', loadComponent: () => import('./pages/no-encontrada.component').then((m) => m.NoEncontradaComponent), canActivate: [sessionGuard, rutaAjenaGuard] },
  { path: 'master', loadComponent: () => import('./pages/no-encontrada.component').then((m) => m.NoEncontradaComponent), canActivate: [sessionGuard, rutaAjenaGuard] },
  { path: '**', loadComponent: () => import('./pages/no-encontrada.component').then((m) => m.NoEncontradaComponent), data: { public: true } }
];