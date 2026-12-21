import { Component, computed, input, output, signal } from '@angular/core';
import { Clase, HoraClase } from '../../core/models';
import { coloresMaterias } from '../../shared/utils/color-materia.util';
import { DIAS, diaDeHoy, seCruzan } from '../../shared/utils/horario.util';

/** Casilla elegida del horario. */
export interface Casilla {
  dia: number;
  hora: HoraClase;
  clase: Clase | null;
}

/** Horario de lunes a viernes: cuadro en computadora, un día a la vez en celular. */
@Component({
  selector: 'app-semana',
  template: `
    <div class="mb-3 flex gap-1 md:hidden" role="group" aria-label="Día">
      @for (d of dias; track d) {
        <button class="btn btn-sm min-w-0 flex-1" type="button" [class]="dia() === $index + 1 ? 'btn-primary' : 'btn-secondary'"
          [attr.aria-pressed]="dia() === $index + 1" [attr.aria-label]="d" (click)="dia.set($index + 1)">{{ d.slice(0, 3) }}</button>
      }
    </div>

    <div class="card overflow-x-auto">
      <table class="w-full table-fixed border-collapse text-sm wrap-break-word">
        <thead>
          <tr class="border-b border-line bg-surface-2 text-left">
            <th class="w-20 p-3 text-xs font-semibold text-ink-500" scope="col">Hora</th>
            @for (d of dias; track d) {
              <th class="p-3 font-semibold" scope="col" [class.max-md:hidden]="dia() !== $index + 1"
                [class.text-primary-700]="hoy === $index + 1">{{ d }}</th>
            }
          </tr>
        </thead>
        <tbody>
          @for (f of filas(); track f.hora.hora_inicio + f.hora.hora_fin) {
            @if (f.receso; as hasta) {
              <tr class="border-b border-line bg-surface-2 text-xs text-ink-500">
                <td class="mono px-3 py-1.5">{{ hasta.desde }}</td>
                <td class="px-3 py-1.5 max-md:hidden" colspan="5">Receso hasta las {{ hasta.hasta }}</td>
                <td class="px-3 py-1.5 md:hidden">Receso hasta las {{ hasta.hasta }}</td>
              </tr>
            }
            <tr class="border-b border-line last:border-0">
              <th class="p-3 text-left align-top font-normal" scope="row">
                <span class="font-semibold">{{ f.hora.numero }}.ª</span>
                <span class="muted mono block text-xs">{{ f.hora.hora_inicio }}<br />{{ f.hora.hora_fin }}</span>
              </th>
              @for (c of f.celdas; track c.dia) {
                <td class="p-1 align-top" [class.max-md:hidden]="dia() !== c.dia">
                  @if (editable()) {
                    <button type="button" (click)="elegir.emit({ dia: c.dia, hora: f.hora, clase: c.clase })"
                      [attr.aria-label]="dias[c.dia - 1] + ', ' + f.hora.numero + '.ª hora: ' + (c.clase?.asignatura ?? 'sin clase')"
                      class="block min-h-18 w-full cursor-pointer rounded-md p-2 text-left"
                      [class]="c.clase ? 'materia' : 'border border-dashed border-line text-center! text-ink-400 hover:border-primary-400 hover:text-primary-600'"
                      [style.--fondo]="c.color?.[0]" [style.--borde]="c.color?.[1]">
                      @if (c.clase; as x) {
                        <span class="block font-semibold text-ink-900">{{ x.asignatura }}</span>
                        <span class="block text-xs text-ink-700">{{ x.docente }}</span>
                      } @else { + }
                    </button>
                  } @else if (c.clase) {
                    <div class="materia min-h-18 rounded-md p-2" [style.--fondo]="c.color?.[0]" [style.--borde]="c.color?.[1]">
                      <span class="block font-semibold text-ink-900">{{ c.clase.curso }}</span>
                      <span class="block text-xs text-ink-700">{{ c.clase.asignatura }}</span>
                    </div>
                  } @else {
                    <span class="block p-2 text-xs text-ink-400">{{ c.ocupada ? '—' : 'Libre' }}</span>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Semana {
  readonly horas = input.required<HoraClase[]>();
  readonly clases = input.required<Clase[]>();
  /** Editable: horario de un curso. Si no, el de un docente. */
  readonly editable = input(false);
  readonly elegir = output<Casilla>();

  protected readonly dias = DIAS;
  protected readonly hoy = diaDeHoy();
  protected readonly dia = signal(this.hoy >= 1 && this.hoy <= 5 ? this.hoy : 1);

  protected readonly filas = computed(() => {
    const colores = coloresMaterias(this.clases().map((c) => ({ id: c.asignatura_id, nombre: c.asignatura })));
    return this.horas().map((hora, i, todas) => {
      const previa = todas[i - 1];
      return {
        hora,
        receso: previa && previa.hora_fin < hora.hora_inicio ? { desde: previa.hora_fin, hasta: hora.hora_inicio } : null,
        celdas: DIAS.map((_, d) => {
          const delDia = this.clases().filter((c) => c.dia_semana === d + 1);
          const clase = delDia.find((c) => c.hora_inicio === hora.hora_inicio && c.hora_fin === hora.hora_fin) ?? null;
          return {
            dia: d + 1,
            clase,
            color: clase ? colores.get(clase.asignatura_id) : null,
            // Está en clase del otro nivel, que tiene otras horas
            ocupada: delDia.some((c) => seCruzan(c, hora)),
          };
        }),
      };
    });
  });
}
