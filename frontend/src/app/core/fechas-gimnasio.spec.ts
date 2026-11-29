import { diaCorto, diaSemanaCorto, fechaLarga, horaEnZona, instanteEnZona, lunesDe, rangoFechas, sumarDias } from './fechas-gimnasio';

describe('fechas-gimnasio', () => {
  it('da la hora de un instante en la zona del gimnasio, no la del navegador', () => {
    expect(horaEnZona('2026-11-07T23:10:00Z', 'America/Bogota')).toBe(18);
    expect(horaEnZona('2026-11-07T23:10:00Z', 'Asia/Tokyo')).toBe(8);
  });

  it('instanteEnZona devuelve el instante UTC de una fecha y hora locales', () => {
    expect(instanteEnZona('2026-11-12', '18:00', 'America/Bogota').toISOString()).toBe('2026-11-12T23:00:00.000Z');
    expect(instanteEnZona('2026-11-12', '00:00', 'America/Bogota').toISOString()).toBe('2026-11-12T05:00:00.000Z');
  });

  it('instanteEnZona respeta el horario de verano de la zona', () => {
    expect(instanteEnZona('2026-01-15', '12:00', 'America/New_York').toISOString()).toBe('2026-01-15T17:00:00.000Z');
    expect(instanteEnZona('2026-07-15', '12:00', 'America/New_York').toISOString()).toBe('2026-07-15T16:00:00.000Z');
  });

  it('calcula el lunes de la semana y suma días', () => {
    expect(lunesDe('2026-11-28')).toBe('2026-11-23');
    expect(lunesDe('2026-11-23')).toBe('2026-11-23');
    expect(lunesDe('2026-11-29')).toBe('2026-11-23');
    expect(sumarDias('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('escribe fechas en español sin depender del idioma del navegador', () => {
    expect(fechaLarga('2026-11-28')).toBe('Sábado 28 de noviembre');
    expect(diaCorto('2026-12-03')).toBe('3 dic');
    expect(diaSemanaCorto('2026-11-24')).toBe('Mar 24');
    expect(rangoFechas('2026-11-23', '2026-11-28')).toBe('23 al 28 de noviembre');
    expect(rangoFechas('2026-11-30', '2026-12-05')).toBe('30 de noviembre al 5 de diciembre');
  });
});
