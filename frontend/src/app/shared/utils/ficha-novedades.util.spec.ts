import { interpretar } from './ficha-novedades.util';

/** "f.. / ..F" → cuadros [hora][a, f, F, C]. */
const hoja = (...horas: string[]) => horas.map((h) => ['a', 'f', 'F', 'C'].map((l) => h.includes(l)));

describe('interpretar la ficha', () => {
  it('sin marcas no registra nada', () => {
    expect(interpretar(hoja('', '', '', '', '', ''))).toEqual({ marcas: [], atrasos: [], notas: [] });
  });

  it('f en todas las horas es falta de todo el día', () => {
    const r = interpretar(hoja('f', 'f', 'f', 'f', 'f', 'fC'));
    expect(r.marcas).toEqual([{ tipo: 'FALTA', hora: null, justificada: false }]);
    expect(r.notas.length).toBe(1);
  });

  it('f en las primeras horas es atraso', () => {
    const r = interpretar(hoja('f', 'f', '', '', '', ''));
    expect(r.marcas).toEqual([]);
    expect(r.atrasos).toEqual([3]);
  });

  it('f después de haber estado es fuga desde esa hora', () => {
    expect(interpretar(hoja('', '', '', 'f', 'f', 'f')).marcas).toEqual([{ tipo: 'FUGA', hora: 4, justificada: false }]);
  });

  it('F y C quedan en su hora', () => {
    const r = interpretar(hoja('a', '', 'C', '', 'F', 'f'));
    expect(r.marcas).toEqual([
      { tipo: 'FUGA', hora: 5, justificada: false },
      { tipo: 'COMPORTAMIENTO', hora: 3, justificada: false },
    ]);
    expect(r.atrasos).toEqual([1]);
  });
});
