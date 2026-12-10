import { Component, inject, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { mensajeError } from '../../utils/mensaje-error.util';
import { CampoClave } from '../campo-clave/campo-clave';

/** Formulario para cambiar la contraseña propia. El contenido proyectado va junto al botón. */
@Component({
  selector: 'app-clave-form',
  imports: [ReactiveFormsModule, CampoClave],
  template: `
    <form class="grid gap-4" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
      <!-- Ayuda a que el navegador guarde la clave con el usuario correcto -->
      <input class="hidden" autocomplete="username" [value]="auth.usuario()?.cedula" readonly />
      <app-campo-clave etiqueta="Contraseña actual" [control]="form.controls.actual" />
      <app-campo-clave etiqueta="Nueva contraseña" ayuda="(mínimo 8 caracteres)" autocompletar="new-password"
        [control]="form.controls.nueva" />
      <app-campo-clave etiqueta="Repite la nueva contraseña" autocompletar="new-password"
        [control]="form.controls.repetida" />
      @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }
      <div class="flex justify-end gap-2">
        <ng-content />
        <button class="btn btn-primary" type="submit" [disabled]="enviando()">Cambiar contraseña</button>
      </div>
    </form>
  `,
})
export class ClaveForm {
  readonly cambiada = output<void>();

  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({ actual: '', nueva: '', repetida: '' });

  protected guardar() {
    const { actual, nueva, repetida } = this.form.getRawValue();
    if (!actual) return this.error.set('Ingresa tu contraseña actual');
    if (nueva.length < 8) return this.error.set('La nueva contraseña debe tener al menos 8 caracteres');
    if (nueva !== repetida) return this.error.set('Las contraseñas no coinciden');

    this.error.set('');
    this.enviando.set(true);
    this.auth.cambiarClave(actual, nueva).subscribe({
      next: () => {
        this.enviando.set(false);
        this.form.reset();
        this.toast.mostrar('Contraseña actualizada');
        this.cambiada.emit();
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
