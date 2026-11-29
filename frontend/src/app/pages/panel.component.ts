import { Component, computed, inject } from '@angular/core';
import { SessionService } from '../core/session.service';
import { PanelGimnasioComponent } from './panel-gimnasio.component';
import { PanelPlataformaComponent } from './panel-plataforma.component';

/**
 * Panel de indicadores (US-45, US-46) en /panel: el Administrador ve el de su gimnasio (mockup 18) y el Master las
 * cifras de la plataforma (mockup 23). Cada vista vive en su componente para que nada de una llegue a la otra.
 */
@Component({
  selector: 'app-panel',
  imports: [PanelGimnasioComponent, PanelPlataformaComponent],
  template: `
    @if (esMaster()) {
      <app-panel-plataforma />
    } @else {
      <app-panel-gimnasio />
    }
  `
})
export class PanelComponent {
  private readonly sesion = inject(SessionService);
  protected readonly esMaster = computed(() => this.sesion.esMaster());
}
