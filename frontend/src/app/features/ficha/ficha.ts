import { DatePipe, Location } from '@angular/common';
import { Component, OnInit, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FichaEstudiante, TipoIncidencia } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { EstudiantesService } from '../../core/services/estudiantes.service';
import { IncidenciasService } from '../../core/services/incidencias.service';
import { ToastService } from '../../core/services/toast.service';
import { VistaPeriodoService } from '../../core/services/vista-periodo.service';
import { Icono } from '../../shared/components/icono/icono';
import { VistaCalendario } from '../../shared/utils/calendario.util';
import { nombreTrimestre, rango } from '../../shared/utils/fecha.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { fichaAPdf } from '../../shared/utils/reportes/pdf.util';
import { historial, resumir } from '../../shared/utils/novedad.util';

/** Ficha del estudiante: datos, resumen del trimestre e historial. */
@Component({
  selector: 'app-ficha',
  imports: [DatePipe, ReactiveFormsModule, Icono],
  templateUrl: './ficha.html',
})
export class Ficha implements OnInit {
  /** Matrícula, desde la ruta. */
  readonly id = input.required({ transform: numberAttribute });

  private readonly estudiantesApi = inject(EstudiantesService);
  private readonly incidenciasApi = inject(IncidenciasService);
  private readonly vistaApi = inject(VistaPeriodoService);
  private readonly toast = inject(ToastService);
  private readonly usuario = inject(AuthService).usuario;
  protected readonly ubicacion = inject(Location);

  protected readonly ficha = signal<FichaEstudiante | null>(null);
  protected readonly vista = signal<VistaCalendario | null>(null);
  protected readonly trimestre = signal(1);
  protected readonly error = signal('');
  protected readonly generando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly nombreTrimestre = nombreTrimestre;

  protected readonly form = inject(NonNullableFormBuilder).group({
    tipo: 'DISCIPLINARIA' as TipoIncidencia,
    descripcion: '',
  });

  protected readonly resumen = computed(() => {
    const v = this.vista();
    const t = v?.periodo.trimestres.find((x) => x.numero === this.trimestre());
    return t ? resumir(this.ficha()?.novedades ?? [], v!, t.fecha_inicio, t.fecha_fin) : null;
  });

  protected readonly datosResumen = computed(() => {
    const r = this.resumen();
    return r && [
      { texto: 'Del trimestre sin justificar', valor: r.porcentaje.toFixed(1) + ' %' },
      { texto: 'Faltas', valor: r.faltas },
      { texto: 'Justificadas', valor: r.justificadas },
      { texto: 'Fugas', valor: r.fugas },
      { texto: 'Mal comportamiento', valor: r.comportamiento },
    ];
  });

  protected readonly sucesos = computed(() => {
    const f = this.ficha();
    return f ? historial(f.novedades, f.incidencias) : [];
  });

  /** Reporte para el representante. Sin las observaciones, que son de uso interno. */
  protected async descargar() {
    const f = this.ficha()!;
    const v = this.vista()!;
    const trimestres = v.periodo.trimestres
      // Sin registros de nadie, un cero solo significa que el trimestre no se cargó
      .filter((t) => rango(t.fecha_inicio, t.fecha_fin).some((d) => v.registros(d)))
      .map((t) => ({ numero: t.numero, ...resumir(f.novedades, v, t.fecha_inicio, t.fecha_fin) }));
    this.generando.set(true);
    try {
      await fichaAPdf(f, v.periodo.nombre, trimestres, historial(f.novedades.filter((n) => v.esLectivo(n.fecha)), []));
    } catch (e) {
      this.toast.mostrar(mensajeError(e));
    } finally {
      this.generando.set(false);
    }
  }

  ngOnInit() {
    this.vistaApi.cargar().subscribe({
      next: ({ vista, trimestre }) => {
        this.vista.set(vista);
        this.trimestre.set(trimestre);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
    this.cargar();
  }

  private cargar() {
    this.estudiantesApi.ficha(this.id()).subscribe({
      next: (f) => this.ficha.set(f),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected puedeQuitar(autorId: number) {
    const u = this.usuario();
    return u?.rol === 'ADMIN' || u?.id === autorId;
  }

  protected agregar() {
    const { tipo, descripcion } = this.form.getRawValue();
    if (!descripcion.trim()) {
      this.toast.mostrar('Escribe qué ocurrió');
      return;
    }
    this.enviando.set(true);
    this.incidenciasApi.crear(this.id(), tipo, descripcion).subscribe({
      next: () => {
        this.form.reset({ tipo });
        this.enviando.set(false);
        this.toast.mostrar('Observación guardada');
        this.cargar();
      },
      error: (e) => {
        this.enviando.set(false);
        this.toast.mostrar(mensajeError(e));
      },
    });
  }

  protected quitar(id: number) {
    if (!confirm('¿Quitar esta observación del historial?')) return;
    this.incidenciasApi.quitar(id).subscribe({
      next: () => this.cargar(),
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}
