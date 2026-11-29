import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { AdministradorComponent } from './administrador.component';

const lista = [
  { id: 1, name: 'Iron Valle', contactEmail: 'a@a.co', timezone: 'America/Bogota', active: true, branchCount: 1, clientCount: 2 },
  { id: 2, name: 'Pulso Fitness', contactEmail: 'b@b.co', timezone: 'America/Bogota', active: true, branchCount: 1, clientCount: 2 }
];

describe('AdministradorComponent · preselección desde el panel del Master', () => {
  let fixture: ComponentFixture<AdministradorComponent>;
  let http: HttpTestingController;

  function montar(org: string | null) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(org === null ? {} : { org }) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdministradorComponent);
    fixture.detectChanges();
    http.expectOne('/api/establishments').flush(lista);
    fixture.detectChanges();
  }
  const select = () => fixture.nativeElement.querySelector('select[name="org"]') as HTMLSelectElement;

  it('elige el gimnasio indicado en ?org= y muestra su sección', async () => {
    montar('2');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')?.textContent).toContain('Administrador vigente');
    expect(select().selectedOptions[0].textContent).toContain('Pulso Fitness');
  });

  it('ignora un ?org= que no es de la lista', async () => {
    montar('99');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')).toBeNull();
  });

  it('sin ?org= no elige ninguno', async () => {
    montar(null);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h2')).toBeNull();
  });
});
