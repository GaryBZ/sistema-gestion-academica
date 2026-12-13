import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CampoClave } from '../../../shared/components/campo-clave/campo-clave';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, CampoClave],
  templateUrl: './login.html',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    cedula: ['', Validators.required],
    clave: ['', Validators.required],
    recordar: [true],
  });

  constructor() {
    if (this.auth.usuario()) this.router.navigateByUrl(this.auth.rutaInicio());
  }

  protected ingresar() {
    if (this.form.invalid) {
      this.error.set('Ingresa tu cédula y contraseña');
      return;
    }
    const { cedula, clave, recordar } = this.form.getRawValue();
    this.error.set('');
    this.enviando.set(true);
    this.auth.login(cedula.trim(), clave, recordar).subscribe({
      next: () => this.router.navigateByUrl(this.auth.rutaInicio()),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
