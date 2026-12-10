import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Periodo } from '../../../../core/models';
import { PeriodosService } from '../../../../core/services/periodos.service';
import { Modal } from '../../../../shared/components/modal/modal';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-periodo-form',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './periodo-form.html',
})
export class PeriodoForm implements OnInit {
  /** null = nuevo. */
  readonly periodo = input.required<Periodo | null>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(PeriodosService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected readonly form = this.fb.group({
    nombre: '',
    trimestres: this.fb.array(
      [1, 2, 3].map((numero) => this.fb.group({ numero, fecha_inicio: '', fecha_fin: '' })),
    ),
  });

  ngOnInit() {
    const p = this.periodo();
    if (p) this.form.patchValue({ nombre: p.nombre, trimestres: p.trimestres });
  }

  protected guardar() {
    const { nombre, trimestres } = this.form.getRawValue();
    // El periodo va del inicio del 1.er trimestre al fin del 3.º
    const datos = { nombre, trimestres, fecha_inicio: trimestres[0].fecha_inicio, fecha_fin: trimestres[2].fecha_fin };
    this.error.set('');
    this.enviando.set(true);
    this.api.guardar(this.periodo()?.id ?? null, datos).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
