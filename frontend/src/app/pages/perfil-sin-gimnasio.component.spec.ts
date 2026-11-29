import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PerfilSinGimnasioComponent } from './perfil-sin-gimnasio.component';

describe('PerfilSinGimnasioComponent', () => {
  let fixture: ComponentFixture<PerfilSinGimnasioComponent>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PerfilSinGimnasioComponent);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('no consulta /me (el API lo rechaza sin gimnasio) y explica cuándo se completan EPS y contacto', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent!;
    expect(texto).toContain('Todavía no tienes afiliación a ningún gimnasio');
    expect(texto).toContain('EPS y contacto de emergencia');
    expect(texto).toContain('Cuando te afilien en recepción');
    // http.verify(): ninguna petición pendiente, en particular GET /api/me.
  });

  it('ofrece cambiar la contraseña, lo único que el API permite sin gimnasio', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-cambiar-contrasena')).not.toBeNull();
    expect(el.querySelector('input[type="password"]')).not.toBeNull();
  });
});
