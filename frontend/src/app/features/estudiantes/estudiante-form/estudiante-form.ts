import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Curso, Estudiante } from '../../../core/models';
import { EstudiantesService } from '../../../core/services/estudiantes.service';
import { Modal } from '../../../shared/components/modal/modal';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-estudiante-form',
  imports: [ReactiveFormsModule, Modal],
  template: `
    <app-modal [titulo]="estudiante() ? 'Editar estudiante' : 'Nuevo estudiante'" (cerrar)="cerrar.emit()">
      <form class="grid gap-4 sm:grid-cols-2" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <label class="field"><span>Apellidos</span><input class="input" formControlName="apellidos" /></label>
        <label class="field"><span>Nombres</span><input class="input" formControlName="nombres" /></label>
        <label class="field">
          <span>Curso</span>
          <select class="input" formControlName="curso_id">
            <option [ngValue]="0" disabled>Elige un curso</option>
            @for (c of cursos(); track c.id) {
              <option [ngValue]="c.id">{{ c.grado }} {{ c.paralelo }} {{ c.figura_profesional }}</option>
            }
          </select>
        </label>
        <label class="field">
          <span>Estado</span>
          <select class="input" formControlName="estado">
            <option value="MATRICULADO">Matriculado</option>
            <option value="RETIRADO">Retirado</option>
          </select>
        </label>
        <label class="field sm:col-span-2">
          <span>Cédula <em>(opcional)</em></span>
          <input class="input" formControlName="cedula" inputmode="numeric" autocomplete="off" />
        </label>
        <label class="field"><span>Representante <em>(opcional)</em></span><input class="input" formControlName="representante_nombre" /></label>
        <label class="field"><span>Teléfono <em>(opcional)</em></span><input class="input" type="tel" formControlName="representante_telefono" /></label>

        @if (error()) { <p class="aviso-error sm:col-span-2" role="alert">{{ error() }}</p> }
        <div class="flex justify-end gap-2 sm:col-span-2">
          <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn btn-primary" type="submit" [disabled]="enviando()">Guardar</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class EstudianteForm implements OnInit {
  /** null = nuevo. */
  readonly estudiante = input.required<Estudiante | null>();
  readonly cursos = input.required<Curso[]>();
  /** Curso propuesto para uno nuevo. */
  readonly cursoId = input(0);
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(EstudiantesService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected readonly form = this.fb.group({
    apellidos: '',
    nombres: '',
    curso_id: 0,
    estado: this.fb.control<Estudiante['estado']>('MATRICULADO'),
    cedula: '',
    representante_nombre: '',
    representante_telefono: '',
  });

  ngOnInit() {
    const e = this.estudiante();
    this.form.patchValue(
      e
        ? {
            ...e,
            cedula: e.cedula ?? '',
            representante_nombre: e.representante_nombre ?? '',
            representante_telefono: e.representante_telefono ?? '',
          }
        : { curso_id: this.cursoId() },
    );
  }

  protected guardar() {
    if (!this.form.controls.curso_id.value) {
      this.error.set('Elige un curso');
      return;
    }
    this.error.set('');
    this.enviando.set(true);
    this.api.guardar(this.estudiante()?.matricula_id ?? null, this.form.getRawValue()).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
