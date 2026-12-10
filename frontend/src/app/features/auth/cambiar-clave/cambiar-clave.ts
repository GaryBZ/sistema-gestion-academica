import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-cambiar-clave',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './cambiar-clave.html',
})
export class CambiarClave {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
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
        this.toast.mostrar('Contraseña actualizada');
        this.router.navigateByUrl(this.auth.rutaInicio());
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
