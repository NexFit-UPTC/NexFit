import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DetalleGimnasio, GimnasiosService } from '../core/gimnasios.service';
import { MarcaComponent } from '../layout/marca.component';

type Estado = 'cargando' | 'listo' | 'no-encontrado' | 'error';

/** Detalle público de un gimnasio (NEX-100): sedes y planes activos. */
@Component({
  selector: 'app-gimnasio-detalle',
  imports: [RouterLink, CurrencyPipe, MarcaComponent],
  template: `
    <div class="fondo">
      <header class="barra">
        <a routerLink="/" aria-label="NexFit, inicio"><app-marca [tamano]="40" /></a>
        <div class="acciones">
          <a class="nf-boton-sec" routerLink="/">Todos los gimnasios</a>
          <a class="nf-boton-sec" routerLink="/login">Iniciar sesión</a>
          <a class="nf-boton" routerLink="/registro">Crear cuenta</a>
        </div>
      </header>

      <main class="contenido">
        @switch (estado()) {
          @case ('cargando') {
            <p class="nf-ayuda" role="status">Cargando gimnasio…</p>
          }
          @case ('no-encontrado') {
            <h1>Gimnasio no encontrado</h1>
            <p class="nf-ayuda">El gimnasio no existe o ya no está disponible.</p>
            <a class="nf-boton enlace" routerLink="/">Ver gimnasios</a>
          }
          @case ('error') {
            <p class="nf-alerta" role="alert">
              No se pudo cargar el gimnasio.
              <button type="button" class="nf-boton-sec reintentar" (click)="cargar()">Reintentar</button>
            </p>
          }
          @case ('listo') {
            @if (gimnasio(); as g) {
              <section class="portada">
                <span class="iniciales" aria-hidden="true">{{ iniciales(g.name) }}</span>
                <div class="portada-texto">
                  <h1>{{ g.name }}</h1>
                  @if (g.branches[0]; as primera) {
                    <p class="nf-ayuda">{{ primera.city }}, {{ primera.department }}</p>
                  }
                  <p class="resumen">
                    <span class="nf-insignia">{{ g.branches.length }} {{ g.branches.length === 1 ? 'sede' : 'sedes' }}</span>
                    <span class="nf-insignia">{{ g.plans.length }} {{ g.plans.length === 1 ? 'plan' : 'planes' }}</span>
                  </p>
                </div>
                <div class="portada-acciones">
                  <a class="nf-boton-sec enlace" routerLink="/registro">Crear cuenta</a>
                  <a class="nf-boton enlace" routerLink="/login" [queryParams]="{ gimnasio: g.id }">Ingresar al gimnasio</a>
                </div>
              </section>

              <section aria-labelledby="planes">
                <h2 id="planes">Planes</h2>
                <p class="nf-ayuda">El pago y la renovación se hacen en recepción.</p>
                @if (g.plans.length === 0) {
                  <p class="nf-vacio">Sin planes activos.</p>
                } @else {
                  <ul class="planes">
                    @for (p of g.plans; track $index) {
                      <li class="nf-tarjeta plan">
                        <h3>{{ p.name }}</h3>
                        <p class="precio">{{ p.price | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}</p>
                        <p class="nf-ayuda">{{ p.durationDays }} días de acceso</p>
                      </li>
                    }
                  </ul>
                }
              </section>

              <section aria-labelledby="sedes">
                <h2 id="sedes">Sedes</h2>
                @if (g.branches.length === 0) {
                  <p class="nf-vacio">Sin sedes activas.</p>
                } @else {
                  <ul class="sedes">
                    @for (s of g.branches; track $index) {
                      <li class="nf-tarjeta">
                        <strong>{{ s.name }}</strong>
                        <span class="nf-ayuda">
                          {{ s.addressLine1 }}@if (s.addressLine2) {, {{ s.addressLine2 }}} · {{ s.city }}, {{ s.department }}
                        </span>
                      </li>
                    }
                  </ul>
                }
              </section>

              <section class="nf-tarjeta afiliar" aria-labelledby="afiliar">
                <h2 id="afiliar">¿Cómo me afilio?</h2>
                <ol>
                  <li><span class="paso" aria-hidden="true">1</span>Crea tu cuenta con tu correo o con Google.</li>
                  <li><span class="paso" aria-hidden="true">2</span>Ve a recepción con tu documento: te afilian y eligen tu plan.</li>
                  <li><span class="paso" aria-hidden="true">3</span>Paga en la sede. Desde ese día entras y reservas desde NexFit.</li>
                </ol>
              </section>
            }
          }
        }
      </main>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .fondo {
      min-height: 100vh;
      background: var(--fondo);
    }
    .barra {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espacio-3);
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--espacio-3) var(--espacio-4);
    }
    .barra a,
    .enlace {
      text-decoration: none;
    }
    .acciones,
    .portada-acciones,
    .resumen {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-2);
      margin: 0;
    }
    .acciones a,
    .enlace {
      min-height: 48px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .contenido {
      display: grid;
      gap: var(--espacio-5);
      max-width: 1200px;
      margin: 0 auto;
      padding: var(--espacio-4) var(--espacio-4) var(--espacio-6);
    }
    h1,
    h2,
    h3 {
      margin: 0;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 2.75rem);
      letter-spacing: -0.04em;
    }
    h2 {
      font-size: 1.5rem;
      letter-spacing: -0.03em;
    }
    h2 + .nf-ayuda {
      margin-top: var(--espacio-1);
    }
    .portada {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espacio-4);
      padding: var(--espacio-4);
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
    }
    .iniciales {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 72px;
      height: 72px;
      font-family: var(--fuente-titulo);
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: var(--radio-grande);
    }
    .portada-texto {
      display: grid;
      flex: 1 1 260px;
      gap: var(--espacio-2);
    }
    ul,
    ol {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .planes,
    .sedes {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: var(--espacio-3);
      margin-top: var(--espacio-3);
    }
    .plan {
      display: grid;
      gap: var(--espacio-2);
    }
    .precio {
      margin: 0;
      font-family: var(--fuente-titulo);
      font-size: 1.75rem;
      font-weight: 700;
      letter-spacing: -0.03em;
    }
    .sedes li {
      display: grid;
      gap: var(--espacio-1);
    }
    .afiliar ol {
      display: grid;
      gap: var(--espacio-3);
      margin-top: var(--espacio-3);
    }
    .afiliar li {
      display: flex;
      align-items: center;
      gap: var(--espacio-12);
    }
    .paso {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: 32px;
      height: 32px;
      font-weight: 600;
      color: var(--sobre-acento);
      background: var(--acento);
      border-radius: 50%;
    }
    .reintentar {
      margin-left: var(--espacio-2);
    }
  `
})
export class GimnasioDetalleComponent implements OnInit {
  private readonly gimnasios = inject(GimnasiosService);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly estado = signal<Estado>('cargando');
  protected readonly gimnasio = signal<DetalleGimnasio | null>(null);
  private id = NaN;

  ngOnInit(): void {
    const crudo = this.ruta.snapshot.paramMap.get('id') ?? '';
    // Un id no numérico no se envía al servidor (daría 400).
    if (!/^\d+$/.test(crudo)) {
      this.estado.set('no-encontrado');
      return;
    }
    this.id = Number(crudo);
    this.cargar();
  }

  protected iniciales(nombre: string): string {
    return nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  protected cargar(): void {
    this.estado.set('cargando');
    this.gimnasios.detalle(this.id).subscribe({
      next: (g) => {
        this.gimnasio.set(g);
        this.estado.set('listo');
      },
      error: (e: HttpErrorResponse) => this.estado.set(e.status === 404 ? 'no-encontrado' : 'error')
    });
  }
}
