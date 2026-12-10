import { Injectable, inject } from '@angular/core';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { VistaCalendario } from '../../shared/utils/calendario.util';
import { hoy } from '../../shared/utils/fecha.util';
import { CalendarioService } from './calendario.service';
import { PeriodosService } from './periodos.service';

/** Calendario del periodo activo y el trimestre que corresponde mostrar. */
@Injectable({ providedIn: 'root' })
export class VistaPeriodoService {
  private readonly periodos = inject(PeriodosService);
  private readonly calendario = inject(CalendarioService);

  cargar() {
    return this.periodos.activo().pipe(
      switchMap((p) => forkJoin([of(p), p ? this.calendario.obtener(p.id) : of(null)])),
      map(([periodo, calendario]) => ({
        vista: periodo && calendario ? new VistaCalendario(periodo, calendario) : null,
        // El actual; en vacaciones, el último que ya empezó
        trimestre: periodo?.trimestres.filter((t) => t.fecha_inicio <= hoy()).at(-1)?.numero ?? 1,
      })),
    );
  }
}
