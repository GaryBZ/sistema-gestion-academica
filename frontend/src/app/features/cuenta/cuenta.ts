import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { ClaveForm } from '../../shared/components/clave-form/clave-form';
import { Icono } from '../../shared/components/icono/icono';
import { TitulosForm, crearTitulos } from '../../shared/components/titulos-form/titulos-form';
import { mensajeError } from '../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-cuenta',
  imports: [ReactiveFormsModule, ClaveForm, TitulosForm, Icono],
  templateUrl: './cuenta.html',
})
export class Cuenta {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected form = this.crearForm();

  constructor() {
    // Trae lo último por si administración cambió algún dato
    this.auth.refrescar().subscribe({
      next: () => {
        if (!this.form.dirty) this.form = this.crearForm();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardar() {
    this.error.set('');
    this.enviando.set(true);
    this.auth.actualizarPerfil(this.form.getRawValue()).subscribe({
      next: () => {
        this.enviando.set(false);
        this.form.markAsPristine();
        this.toast.mostrar('Tu información se actualizó');
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }

  private crearForm() {
    const u = this.auth.usuario();
    return this.fb.group({
      correo: u?.correo ?? '',
      telefono: u?.telefono ?? '',
      titulos: crearTitulos(u?.titulos),
    });
  }
}
