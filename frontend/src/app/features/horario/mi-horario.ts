import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Clase, HoraClase } from '../../core/models';
import { HorariosService } from '../../core/services/horarios.service';
import { horasDeDocente } from '../../shared/utils/horario.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { Semana } from './semana';

@Component({
  selector: 'app-mi-horario',
  imports: [Semana],
  template: `
    <p class="eyebrow">Docente</p>
    <h1 class="mt-1 text-2xl">Mi horario</h1>
    @if (datos(); as d) {
      <p class="muted mb-4 text-sm">
        {{ d.clases.length ? d.clases.length + ' horas de clase a la semana en ' + cursos() + (cursos() === 1 ? ' curso' : ' cursos')
          : 'Administración aún no te asigna horas de clase.' }}
      </p>
      @if (d.clases.length) { <app-semana [horas]="horas()" [clases]="d.clases" /> }
    } @else {
      <p class="mt-4" [class]="error() ? 'aviso-error' : 'muted'">{{ error() || 'Cargando…' }}</p>
    }
  `,
})
export class MiHorario {
  protected readonly datos = signal<{ horas: HoraClase[]; clases: Clase[] } | null>(null);
  protected readonly error = signal('');
  protected readonly horas = computed(() => horasDeDocente(this.datos()!.horas, this.datos()!.clases));
  protected readonly cursos = computed(() => new Set(this.datos()!.clases.map((c) => c.curso_id)).size);

  constructor() {
    const api = inject(HorariosService);
    forkJoin([api.horas(), api.listar()]).subscribe({
      next: ([horas, clases]) => this.datos.set({ horas, clases }),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
