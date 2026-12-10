import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { Periodo } from '../../../../core/models';
import { PeriodosService } from '../../../../core/services/periodos.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Icono } from '../../../../shared/components/icono/icono';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';
import { PeriodoForm } from '../periodo-form/periodo-form';

@Component({
  selector: 'app-periodo-list',
  imports: [DatePipe, Icono, PeriodoForm],
  templateUrl: './periodo-list.html',
})
export class PeriodoList {
  private readonly api = inject(PeriodosService);
  private readonly toast = inject(ToastService);

  protected readonly periodos = signal<Periodo[] | null>(null);
  protected readonly error = signal('');
  /** undefined = formulario cerrado; null = nuevo. */
  protected readonly editando = signal<Periodo | null | undefined>(undefined);
  protected readonly estados = { ACTIVO: 'Activo', PLANIFICADO: 'Planificado', CERRADO: 'Cerrado' };

  constructor() {
    this.cargar();
  }

  protected cargar() {
    this.api.listar().subscribe({
      next: (p) => this.periodos.set(p),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardado() {
    this.editando.set(undefined);
    this.toast.mostrar('Periodo guardado');
    this.cargar();
  }

  protected activar(p: Periodo) {
    if (!confirm(`¿Activar el periodo ${p.nombre}? El periodo activo actual quedará cerrado.`)) return;
    this.api.activar(p.id).subscribe({
      next: () => this.cargar(),
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}
