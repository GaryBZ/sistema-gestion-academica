import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { Curso, Periodo, Usuario } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CursosService } from '../../../core/services/cursos.service';
import { PeriodosService } from '../../../core/services/periodos.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

interface Datos {
  periodo: Periodo | null;
  cursos: Curso[];
  docentes: Usuario[];
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  private readonly cursosApi = inject(CursosService);

  protected readonly datos = signal<Datos | null>(null);
  protected readonly error = signal('');

  protected readonly resumen = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const cursos = d.cursos.filter((c) => c.activo);
    return [
      { texto: 'Cursos', valor: cursos.length, ruta: '/admin/cursos' },
      { texto: 'Estudiantes', valor: cursos.reduce((n, c) => n + c.total_estudiantes, 0), ruta: '/admin/cursos' },
      { texto: 'Docentes', valor: d.docentes.filter((u) => u.activo).length, ruta: '/admin/personal' },
      { texto: 'Cursos sin tutor', valor: cursos.filter((c) => !c.tutor_id).length, ruta: '/admin/cursos' },
    ];
  });

  constructor() {
    const periodo$ = inject(PeriodosService).activo().pipe(
      switchMap((periodo) =>
        (periodo ? this.cursosApi.listar(periodo.id) : of<Curso[]>([])).pipe(map((cursos) => ({ periodo, cursos }))),
      ),
    );
    forkJoin([periodo$, inject(UsuariosService).listar('DOCENTE')]).subscribe({
      next: ([p, docentes]) => this.datos.set({ ...p, docentes }),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected estadoTrimestre(inicio: string, fin: string): string {
    const d = new Date();
    const hoy = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    return hoy < inicio ? 'Próximo' : hoy > fin ? 'Finalizado' : 'En curso';
  }
}
