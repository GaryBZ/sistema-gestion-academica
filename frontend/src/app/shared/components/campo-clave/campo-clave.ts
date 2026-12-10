import { Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Icono } from '../icono/icono';

let siguienteId = 0;

/** Campo de contraseña con el ojo para mostrarla u ocultarla. */
@Component({
  selector: 'app-campo-clave',
  imports: [ReactiveFormsModule, Icono],
  template: `
    <div class="field">
      <label class="text-sm font-semibold text-ink-700" [for]="id">
        {{ etiqueta() }} @if (ayuda()) { <em>{{ ayuda() }}</em> }
      </label>
      <div class="relative">
        <input class="input pr-12" [id]="id" [type]="visible() ? 'text' : 'password'" [formControl]="control()"
          [autocomplete]="autocompletar()" />
        <button type="button" (click)="visible.set(!visible())" [attr.aria-pressed]="visible()"
          [attr.aria-label]="visible() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
          class="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-r-md text-ink-500 hover:text-ink-900">
          <app-icono [nombre]="visible() ? 'ojo-cerrado' : 'ojo'" [tamano]="20" />
        </button>
      </div>
    </div>
  `,
})
export class CampoClave {
  readonly control = input.required<FormControl<string>>();
  readonly etiqueta = input('Contraseña');
  readonly ayuda = input('');
  readonly autocompletar = input('current-password');
  protected readonly id = `clave-${siguienteId++}`;
  protected readonly visible = signal(false);
}
