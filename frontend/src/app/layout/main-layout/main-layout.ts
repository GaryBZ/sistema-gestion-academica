import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PeriodosService } from '../../core/services/periodos.service';
import { BottomNav } from '../bottom-nav/bottom-nav';
import { MENU } from '../menu';
import { Navbar } from '../navbar/navbar';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Sidebar, Navbar, BottomNav],
  template: `
    <div class="min-h-dvh md:grid md:grid-cols-[256px_minmax(0,1fr)]">
      <app-sidebar class="hidden md:block" [opciones]="opciones()" />
      <div class="min-w-0">
        <app-navbar class="md:hidden" />
        <main class="mx-auto w-full max-w-7xl px-4 pt-5 pb-28 md:px-8 md:py-8"><router-outlet /></main>
      </div>
      <app-bottom-nav class="md:hidden" [opciones]="opciones()" />
    </div>
  `,
})
export class MainLayout {
  private readonly auth = inject(AuthService);
  protected readonly opciones = computed(() => MENU[this.auth.usuario()?.rol ?? 'ESTUDIANTE']);

  constructor() {
    // Para la tarjeta del menú. Si falla, simplemente no se muestra.
    inject(PeriodosService).activo().subscribe({ error: () => {} });
  }
}
