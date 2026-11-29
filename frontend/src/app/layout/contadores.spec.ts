import { contarFueraDeServicio, DIAS_POR_VENCER } from './contadores';
import type { Equipo } from '../core/equipos.service';

describe('contarFueraDeServicio', () => {
  const equipo = (status: Equipo['status']): Equipo => ({
    id: 1,
    branchId: 1,
    branchName: 'Centro',
    name: 'Prensa 45°',
    category: 'Fuerza',
    status,
    acquisitionDate: null,
    imageUrl: null
  });

  it('cuenta solo los fuera de servicio', () => {
    expect(contarFueraDeServicio([equipo('available'), equipo('out_of_service'), equipo('maintenance'), equipo('out_of_service')])).toBe(2);
  });

  it('sin equipos el contador es cero', () => {
    expect(contarFueraDeServicio([])).toBe(0);
  });

  it('la ventana de «por vencer» es de 7 días', () => {
    expect(DIAS_POR_VENCER).toBe(7);
  });
});
