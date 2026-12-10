import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PeriodosService } from '../../core/services/periodos.service';
import { Icono } from '../../shared/components/icono/icono';
import { hoy, nombreTrimestre, semanaDelTrimestre } from '../../shared/utils/fecha.util';
import { OpcionMenu } from '../menu';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icono],
  templateUrl: './sidebar.html',
})
export class Sidebar {
  readonly opciones = input.required<OpcionMenu[]>();
  protected readonly auth = inject(AuthService);
  protected readonly periodo = inject(PeriodosService).actual;

  protected readonly momento = computed(() => {
    const h = hoy();
    const t = this.periodo()?.trimestres.find((x) => h >= x.fecha_inicio && h <= x.fecha_fin);
    return t ? `${nombreTrimestre(t.numero)} · Semana ${semanaDelTrimestre(t.fecha_inicio, h)}` : 'Vacaciones';
  });
}
