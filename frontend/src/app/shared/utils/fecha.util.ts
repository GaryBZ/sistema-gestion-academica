// Las fechas se manejan como texto 'AAAA-MM-DD', igual que en la API: se
// comparan con < y > y no las altera la zona horaria.

export function aTexto(d: Date): string {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function aFecha(texto: string): Date {
  const [anio, mes, dia] = texto.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

export const hoy = () => aTexto(new Date());

export function esFinDeSemana(texto: string): boolean {
  return [0, 6].includes(aFecha(texto).getDay());
}

/** Todos los días entre dos fechas, ambas incluidas. */
export function rango(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  for (const d = aFecha(desde); aTexto(d) <= hasta; d.setDate(d.getDate() + 1)) dias.push(aTexto(d));
  return dias;
}

const ordinal = ['1er', '2do', '3er'];
export const nombreTrimestre = (numero: number) => `${ordinal[numero - 1]} Trimestre`;

/** Semana del trimestre a la que pertenece la fecha (la primera es 1). */
export function semanaDelTrimestre(inicio: string, fecha: string): number {
  const lunes = aFecha(inicio);
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  return Math.floor(Math.round((aFecha(fecha).getTime() - lunes.getTime()) / 86_400_000) / 7) + 1;
}

export function estadoTrimestre(t: { fecha_inicio: string; fecha_fin: string }) {
  const h = hoy();
  return h < t.fecha_inicio ? 'Próximo' : h > t.fecha_fin ? 'Finalizado' : 'En curso';
}
