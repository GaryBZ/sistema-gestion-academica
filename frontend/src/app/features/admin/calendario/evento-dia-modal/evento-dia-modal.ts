import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Calendario, EstadoMarcado } from '../../../../core/models';
import { CalendarioService } from '../../../../core/services/calendario.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Modal } from '../../../../shared/components/modal/modal';
import { NOMBRE_ESTADO, VistaCalendario } from '../../../../shared/utils/calendario.util';
import { aFecha, esFinDeSemana, nombreTrimestre, rango } from '../../../../shared/utils/fecha.util';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

type Opcion = EstadoMarcado | 'NORMAL';

@Component({
  selector: 'app-evento-dia-modal',
  imports: [FormsModule, Modal, DatePipe],
  templateUrl: './evento-dia-modal.html',
})
export class EventoDiaModal implements OnInit {
  readonly fecha = input.required<string>();
  readonly vista = input.required<VistaCalendario>();
  readonly guardado = output<Calendario>();
  readonly cerrar = output<void>();

  private readonly api = inject(CalendarioService);
  private readonly toast = inject(ToastService);

  protected readonly estado = signal<Opcion>('NORMAL');
  protected readonly descripcion = signal('');
  protected readonly hasta = signal('');
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected readonly dia = computed(() => aFecha(this.fecha()));
  protected readonly trimestre = computed(() => {
    const t = this.vista().trimestre(this.fecha());
    return t ? nombreTrimestre(t.numero) : 'Fuera de trimestre';
  });

  protected readonly opciones = computed(() => {
    const normal = this.vista().estadoNormal(this.fecha());
    const lectivo = normal === 'LABORABLE';
    return [
      {
        valor: 'NORMAL' as Opcion,
        texto: NOMBRE_ESTADO[normal],
        detalle: lectivo ? 'Hay clases' : 'Sin clases',
        color: lectivo ? 'var(--cal-laborable)' : 'var(--ink-400)',
      },
      // Un sábado o un día de vacaciones se puede habilitar para recuperar clases
      ...(lectivo
        ? []
        : [{ valor: 'LABORABLE' as Opcion, texto: 'Recuperación', detalle: 'Hay clases', color: 'var(--cal-laborable)' }]),
      { valor: 'FERIADO' as Opcion, texto: 'Feriado', detalle: 'Nacional o local', color: 'var(--cal-feriado)' },
      { valor: 'SUSPENSION' as Opcion, texto: 'Suspensión', detalle: 'Imprevisto o fuerza mayor', color: 'var(--cal-suspension)' },
      { valor: 'EXAMENES' as Opcion, texto: 'Exámenes', detalle: 'Hay clases', color: 'var(--cal-examenes)' },
    ];
  });

  /** Días que cambiarían: en un rango se omiten los fines de semana. */
  private readonly afectados = computed(() => {
    const fin = this.hasta() > this.fecha() ? this.hasta() : this.fecha();
    const dias = rango(this.fecha(), fin);
    return dias.length === 1 ? dias : dias.filter((d) => !esFinDeSemana(d));
  });

  protected readonly aviso = computed(() => {
    const dias = this.afectados();
    const v = this.vista();
    const sumar = (f: (d: string) => number) => dias.reduce((n, d) => n + f(d), 0);
    const anuladas = sumar((d) => v.anuladas(d));
    if (this.estado() === 'FERIADO' || this.estado() === 'SUSPENSION') {
      const nuevas = sumar((d) => v.registros(d)) - anuladas;
      if (nuevas > 0) {
        return `Registros que ya hay ese día: ${nuevas}. No se borran, pero dejarán de contar en las faltas y reportes.`;
      }
      return dias.length > 1 ? `No se podrá registrar asistencia en estos ${dias.length} días.` : 'No se podrá registrar asistencia este día.';
    }
    return anuladas > 0 ? `Registros que volverán a contar: ${anuladas}.` : '';
  });

  ngOnInit() {
    const marca = this.vista().marca(this.fecha());
    this.descripcion.set(marca?.descripcion ?? '');
    // Un LABORABLE explícito en un día que ya lo es equivale a no marcarlo
    const redundante = marca?.estado === this.vista().estadoNormal(this.fecha());
    if (marca && !redundante) this.estado.set(marca.estado);
  }

  protected guardar() {
    const estado = this.estado();
    if (estado !== 'NORMAL' && !this.descripcion().trim()) {
      this.error.set('Agrega una descripción, por ejemplo el motivo');
      return;
    }
    if (this.hasta() && this.hasta() < this.fecha()) {
      this.error.set('La fecha final debe ser posterior a la inicial');
      return;
    }
    const dias = this.afectados().length;
    this.error.set('');
    this.enviando.set(true);
    this.api
      .marcar({
        periodo_id: this.vista().periodo.id,
        desde: this.fecha(),
        hasta: this.hasta() || this.fecha(),
        estado,
        descripcion: estado === 'NORMAL' ? null : this.descripcion(),
      })
      .subscribe({
        next: (calendario) => {
          this.toast.mostrar(dias > 1 ? `${dias} días actualizados` : 'Día actualizado');
          this.guardado.emit(calendario);
        },
        error: (e) => {
          this.error.set(mensajeError(e));
          this.enviando.set(false);
        },
      });
  }
}
