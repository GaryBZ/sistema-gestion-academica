import { Component, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-docente-inicio',
  template: `
    <p class="eyebrow">Docente</p>
    <h1 class="mt-1 text-2xl">Hola, {{ auth.usuario()?.nombres }}</h1>
    <section class="card mt-5 p-6">
      <h2 class="text-lg">Tus clases aparecerán aquí</h2>
      <p class="muted mt-1">La toma de lista estará disponible cuando se asignen materias y horarios.</p>
    </section>
  `,
})
export class Inicio {
  protected readonly auth = inject(AuthService);
}
