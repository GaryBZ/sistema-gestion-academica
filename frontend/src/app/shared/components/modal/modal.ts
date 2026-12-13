import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { Icono } from '../icono/icono';

/**
 * Ventana sobre <dialog> nativo (foco atrapado y cierre con Esc incluidos).
 * Se muestra al crearse: usar dentro de un @if y quitarlo en (cerrar).
 */
@Component({
  selector: 'app-modal',
  imports: [Icono],
  template: `
    <dialog #dialogo (close)="cerrar.emit()" [attr.aria-label]="titulo()"
      [class]="ancho() === 'amplio' ? 'max-w-5xl' : 'max-w-xl'"
      class="m-auto w-[calc(100%-2rem)] max-h-[calc(100dvh-2rem)] overflow-auto rounded-lg bg-surface p-0 text-ink-900 shadow-lg backdrop:bg-primary-950/50">
      <header class="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4">
        <div>
          @if (subtitulo()) { <p class="eyebrow">{{ subtitulo() }}</p> }
          <h2 class="text-lg first-letter:uppercase">{{ titulo() }}</h2>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" (click)="dialogo.close()" aria-label="Cerrar">
          <app-icono nombre="cerrar" />
        </button>
      </header>
      <div class="p-5"><ng-content /></div>
    </dialog>
  `,
})
export class Modal {
  readonly titulo = input.required<string>();
  readonly subtitulo = input('');
  readonly ancho = input<'normal' | 'amplio'>('normal');
  readonly cerrar = output<void>();
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    afterNextRender(() => this.dialogo().nativeElement.showModal());
  }
}
