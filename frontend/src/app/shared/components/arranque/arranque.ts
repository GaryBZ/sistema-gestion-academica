import { Component, ElementRef, afterNextRender, computed, inject, signal, DestroyRef } from '@angular/core';

/** Pantalla que se ve mientras el servidor se pone en marcha. Los estilos están en index.html. */
@Component({
  selector: 'app-arranque',
  host: { class: 'arranque', popover: 'manual', role: 'status' },
  template: `
    <img src="brand/escudo.webp" alt="" />
    <div class="arranque-barras" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <strong>Levantando el sistema…</strong>
    <p>{{ mensaje() }}</p>
    <div class="arranque-avance" aria-hidden="true"><i></i></div>
    <small aria-hidden="true">{{ segundos() }} s</small>
  `,
})
export class Arranque {
  protected readonly segundos = signal(0);
  protected readonly mensaje = computed(() => {
    const s = this.segundos();
    if (s < 20) return 'El servidor estaba en reposo y se está encendiendo. Suele tardar cerca de un minuto.';
    if (s < 45) return 'Conectando con los datos del colegio. No cierres esta ventana.';
    if (s < 90) return 'Ya casi está listo…';
    return 'Está tardando más de lo normal. Seguimos intentando; revisa también tu conexión a internet.';
  });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Como popover queda por encima de cualquier ventana abierta
    afterNextRender(() => el.showPopover?.());
    const reloj = setInterval(() => this.segundos.update((s) => s + 1), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
  }
}
