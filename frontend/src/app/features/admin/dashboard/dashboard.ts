import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { Calendario, Curso, Usuario } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarioService } from '../../../core/services/calendario.service';
import { CursosService } from '../../../core/services/cursos.service';
import { PeriodosService } from '../../../core/services/periodos.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { Icono, NombreIcono } from '../../../shared/components/icono/icono';
import { NOMBRE_ESTADO, VistaCalendario } from '../../../shared/utils/calendario.util';
import { estadoTrimestre, hoy, nombreTrimestre } from '../../../shared/utils/fecha.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

interface Datos {
  cursos: Curso[];
  docentes: Usuario[];
  vista: VistaCalendario | null;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, Icono],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  private readonly cursosApi = inject(CursosService);
  private readonly calendarioApi = inject(CalendarioService);

  protected readonly datos = signal<Datos | null>(null);
  protected readonly error = signal('');
  protected readonly hoy = hoy();
  protected readonly nombreEstado = NOMBRE_ESTADO;
  protected readonly nombreTrimestre = nombreTrimestre;
  protected readonly estadoTrimestre = estadoTrimestre;

  protected readonly resumen = computed(() => {
    const d = this.datos();
    if (!d) return [];
    const cursos = d.cursos.filter((c) => c.activo);
    const tarjeta = (texto: string, valor: number, ruta: string, icono: NombreIcono) => ({ texto, valor, ruta, icono });
    return [
      tarjeta('Cursos', cursos.length, '/admin/cursos', 'cursos'),
      tarjeta('Estudiantes', cursos.reduce((n, c) => n + c.total_estudiantes, 0), '/estudiantes', 'tutor'),
      tarjeta('Docentes', d.docentes.filter((u) => u.activo).length, '/admin/personal', 'personal'),
      tarjeta('Cursos sin tutor', cursos.filter((c) => !c.tutor_id).length, '/admin/cursos', 'cuenta'),
    ];
  });

  constructor() {
    const delPeriodo$ = inject(PeriodosService).activo().pipe(
      switchMap((periodo) =>
        forkJoin({
          periodo: of(periodo),
          cursos: periodo ? this.cursosApi.listar(periodo.id) : of<Curso[]>([]),
          calendario: periodo ? this.calendarioApi.obtener(periodo.id) : of<Calendario>({ dias: [], registros: [] }),
        }),
      ),
    );
    forkJoin([delPeriodo$, inject(UsuariosService).listar('DOCENTE')]).subscribe({
      next: ([{ periodo, cursos, calendario }, docentes]) =>
        this.datos.set({ cursos, docentes, vista: periodo && new VistaCalendario(periodo, calendario) }),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
