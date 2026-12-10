import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { BottomNav } from '../bottom-nav/bottom-nav';
import { MENU } from '../menu';
import { Navbar } from '../navbar/navbar';
import { Sidebar } from '../sidebar/sidebar';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Sidebar, Navbar, BottomNav],
  template: `
    <div class="grid min-h-dvh md:grid-cols-[248px_1fr]">
      <app-sidebar class="hidden md:block" [opciones]="opciones()" />
      <div class="flex min-w-0 flex-col">
        <app-navbar />
        <main class="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 md:px-8 md:py-7"><router-outlet /></main>
      </div>
      <app-bottom-nav class="md:hidden" [opciones]="opciones()" />
    </div>
  `,
})
export class MainLayout {
  private readonly auth = inject(AuthService);
  protected readonly opciones = computed(() => MENU[this.auth.usuario()?.rol ?? 'ESTUDIANTE']);
}
