import { Component, input } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Titulo } from '../../../core/models';
import { Icono } from '../icono/icono';

type TituloGrupo = FormGroup<{ nivel: FormControl<string>; titulo: FormControl<string> }>;
export type TitulosArray = FormArray<TituloGrupo>;

function crearTitulo(t: Titulo = { nivel: 'Tercer Nivel', titulo: '' }): TituloGrupo {
  return new FormGroup({
    nivel: new FormControl(t.nivel, { nonNullable: true }),
    titulo: new FormControl(t.titulo, { nonNullable: true }),
  });
}

export const crearTitulos = (titulos: Titulo[] = []): TitulosArray => new FormArray(titulos.map(crearTitulo));

/** Lista editable de títulos académicos. */
@Component({
  selector: 'app-titulos-form',
  imports: [ReactiveFormsModule, Icono],
  template: `
    <fieldset class="grid gap-2">
      <legend class="mb-2 text-sm font-semibold text-ink-700">Títulos académicos</legend>
      @for (t of titulos().controls; track t) {
        <div class="flex flex-wrap gap-2 sm:flex-nowrap" [formGroup]="t">
          <select class="input sm:w-48!" formControlName="nivel" aria-label="Nivel">
            @for (n of niveles; track n) { <option [value]="n">{{ n }}</option> }
          </select>
          <input class="input min-w-0 flex-1" formControlName="titulo" aria-label="Título"
            placeholder="Ej. Licenciado en Educación" />
          <button class="btn btn-ghost" type="button" aria-label="Quitar título" (click)="titulos().removeAt($index)">
            <app-icono nombre="cerrar" />
          </button>
        </div>
      }
      <button class="btn btn-secondary btn-sm justify-self-start" type="button" (click)="agregar()">
        <app-icono nombre="mas" [tamano]="16" /> Agregar título
      </button>
    </fieldset>
  `,
})
export class TitulosForm {
  readonly titulos = input.required<TitulosArray>();
  protected readonly niveles = ['Bachillerato', 'Técnico / Tecnológico', 'Tercer Nivel', 'Cuarto Nivel'];

  protected agregar() {
    this.titulos().push(crearTitulo());
  }
}
