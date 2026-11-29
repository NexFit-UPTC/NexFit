import { Component, computed, ElementRef, HostListener, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { SessionService } from '../core/session.service';
import { comandosParaGrupos, type Comando } from './comandos';
import type { GrupoVisible } from './layout.component';

/**
 * Buscador de comandos Ctrl+K (N3): las secciones del menú según el rol y las
 * búsquedas por nombre, sin salir del teclado. Solo abre navegaciones y
 * acciones que ya existen en la aplicación.
 */
@Component({
  selector: 'app-paleta-comandos',
  imports: [FormsModule],
  template: `
    @if (abierto()) {
      <button type="button" class="paleta-fondo" (click)="cerrar()" aria-label="Cerrar buscador"></button>
      <div class="paleta" role="dialog" aria-modal="true" aria-label="Buscador de comandos">
        <input
          #entrada
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="paleta-lista"
          [attr.aria-activedescendant]="activoId()"
          [ngModel]="consulta()"
          (ngModelChange)="consulta.set($event); alEscribir()"
          (keydown)="alTecla($event)"
          placeholder="Escribe un comando o busca por nombre…"
          aria-label="Buscar comando"
        />
        <ul id="paleta-lista" role="listbox" aria-label="Comandos">
          @for (c of comandos(); track c.titulo; let i = $index) {
            <li
              role="option"
              tabindex="0"
              [id]="'paleta-opcion-' + i"
              [attr.aria-selected]="i === activo()"
              [class.activa]="i === activo()"
              (click)="ejecutar(c)"
              (keydown)="alTeclaOpcion($event, c)"
            >
              <span>{{ c.titulo }}</span>
              <small>{{ c.detalle }}</small>
            </li>
          } @empty {
            <li class="paleta-vacio">Sin resultados para «{{ consulta() }}».</li>
          }
        </ul>
        <p class="paleta-ayuda">↑ ↓ para moverte · Enter para ir · Esc para cerrar</p>
      </div>
    }
  `,
  styles: `
    .paleta-fondo {
      position: fixed;
      inset: 0;
      z-index: 60;
      padding: 0;
      background: rgb(18 21 26 / 0.45);
      border: 0;
      cursor: pointer;
    }
    .paleta {
      position: fixed;
      top: 15vh;
      left: 50%;
      z-index: 61;
      width: min(560px, 92vw);
      overflow: hidden;
      background: var(--superficie);
      border: 1px solid var(--borde);
      border-radius: var(--radio-grande);
      box-shadow: var(--sombra);
      transform: translateX(-50%);
      animation: nf-aparecer var(--duracion-desvanecido) var(--curva-salida) both;
    }
    .paleta input {
      width: 100%;
      min-height: 52px;
      padding: 12px 16px;
      font: inherit;
      color: var(--texto);
      background: transparent;
      border: 0;
      border-bottom: 1px solid var(--borde);
      outline: none;
    }
    .paleta ul {
      max-height: 320px;
      margin: 0;
      padding: 6px;
      overflow-y: auto;
      list-style: none;
    }
    .paleta li {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--espacio-3);
      padding: 10px 12px;
      border-radius: var(--radio);
      cursor: pointer;
    }
    .paleta li small {
      flex: none;
      color: var(--texto-suave);
    }
    .paleta li.activa {
      background: var(--acento-suave);
    }
    .paleta-vacio {
      cursor: default;
    }
    .paleta-ayuda {
      margin: 0;
      padding: 8px 16px;
      font-size: 0.8125rem;
      color: var(--texto-suave);
      border-top: 1px solid var(--borde);
    }
  `
})
export class PaletaComandosComponent {
  /** Grupos visibles del menú (los mismos que dibuja la barra lateral). */
  readonly grupos = input<GrupoVisible[]>([]);

  private readonly router = inject(Router);
  private readonly sesion = inject(SessionService);
  private readonly entradaRef = viewChild<ElementRef<HTMLInputElement>>('entrada');

  protected readonly abierto = signal(false);
  protected readonly consulta = signal('');
  protected readonly activo = signal(0);

  protected readonly comandos = computed(() => comandosParaGrupos(this.grupos(), this.sesion.roles(), this.consulta()));
  protected readonly activoId = computed(() =>
    this.comandos().length ? `paleta-opcion-${Math.min(this.activo(), this.comandos().length - 1)}` : null
  );

  @HostListener('document:keydown', ['$event'])
  protected atajo(evento: KeyboardEvent): void {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === 'k') {
      evento.preventDefault();
      if (this.abierto()) this.cerrar();
      else this.abrir();
      return;
    }
    if (evento.key === 'Escape' && this.abierto()) {
      this.cerrar();
    }
  }

  abrir(): void {
    this.consulta.set('');
    this.activo.set(0);
    this.abierto.set(true);
    setTimeout(() => this.entradaRef()?.nativeElement.focus(), 0);
  }

  cerrar(): void {
    this.abierto.set(false);
    this.consulta.set('');
    this.activo.set(0);
  }

  protected alEscribir(): void {
    this.activo.set(0);
  }

  protected alTecla(evento: KeyboardEvent): void {
    const total = this.comandos().length;
    if (evento.key === 'ArrowDown' && total) {
      evento.preventDefault();
      this.activo.set(Math.min(this.activo() + 1, total - 1));
    } else if (evento.key === 'ArrowUp' && total) {
      evento.preventDefault();
      this.activo.set(Math.max(this.activo() - 1, 0));
    } else if (evento.key === 'Enter' && total) {
      evento.preventDefault();
      this.ejecutar(this.comandos()[Math.min(this.activo(), total - 1)]);
    }
  }

  protected alTeclaOpcion(evento: KeyboardEvent, comando: Comando): void {
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      this.ejecutar(comando);
    }
  }

  protected ejecutar(comando: Comando): void {
    this.cerrar();
    void this.router.navigate([comando.ruta], comando.queryParams ? { queryParams: comando.queryParams } : undefined);
  }
}
