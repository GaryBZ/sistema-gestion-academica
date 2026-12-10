import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ClaveForm } from '../../../shared/components/clave-form/clave-form';

/** Cambio obligatorio en el primer ingreso. El voluntario está en "Mi cuenta". */
@Component({
  selector: 'app-cambiar-clave',
  imports: [ClaveForm],
  template: `
    <main class="flex min-h-dvh items-center justify-center p-5">
      <div class="card w-full max-w-md p-6">
        <img src="brand/isotipo.webp" alt="" class="mb-4 h-14" />
        <h1 class="text-2xl">Crea tu contraseña</h1>
        <p class="muted mt-1 mb-5">Por seguridad, cambia tu cédula por una contraseña propia antes de continuar.</p>
        <app-clave-form (cambiada)="continuar()">
          <button class="btn btn-ghost" type="button" (click)="auth.salir()">Salir</button>
        </app-clave-form>
      </div>
    </main>
  `,
})
export class CambiarClave {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected continuar() {
    this.router.navigateByUrl(this.auth.rutaInicio());
  }
}
