import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Periodo, ResultadoImportacion } from '../../../core/models';
import { EstudiantesService } from '../../../core/services/estudiantes.service';
import { Modal } from '../../../shared/components/modal/modal';
import { HojaLeida, leerExcel } from '../../../shared/utils/excel-asistencia.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-importar-excel',
  imports: [Modal],
  templateUrl: './importar-excel.html',
})
export class ImportarExcel {
  readonly periodo = input.required<Periodo>();
  readonly importado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(EstudiantesService);

  protected readonly hojas = signal<HojaLeida[] | null>(null);
  /** Hojas que el usuario desmarcó. */
  protected readonly excluidas = signal<ReadonlySet<string>>(new Set());
  protected readonly resultado = signal<ResultadoImportacion | null>(null);
  protected readonly error = signal('');
  protected readonly ocupado = signal(false);

  protected readonly filas = computed(() =>
    (this.hojas() ?? []).map((h) => {
      const marcas = h.curso?.estudiantes.flatMap((e) => e.marcas) ?? [];
      const contar = (tipo: string, justificada = false) =>
        marcas.filter((m) => m.tipo === tipo && m.justificada === justificada).length;
      return {
        ...h,
        incluida: !!h.curso && !this.excluidas().has(h.hoja),
        faltas: contar('FALTA'),
        justificadas: contar('FALTA', true),
        fugas: contar('FUGA'),
        comportamientos: contar('COMPORTAMIENTO'),
      };
    }));

  protected readonly elegidas = computed(() => this.filas().filter((f) => f.incluida).map((f) => f.curso!));
  protected readonly problemas = computed(() =>
    this.filas().flatMap((f) => f.problemas.map((p) => `${f.hoja.trim()}: ${p}`)));
  protected readonly totalEstudiantes = computed(() => this.elegidas().reduce((n, c) => n + c.estudiantes.length, 0));

  protected async elegir(entrada: HTMLInputElement) {
    const archivo = entrada.files?.[0];
    entrada.value = ''; // permite volver a elegir el mismo archivo ya corregido
    if (!archivo) return;
    this.error.set('');
    this.hojas.set(null);
    this.excluidas.set(new Set());
    this.ocupado.set(true);
    try {
      this.hojas.set(await leerExcel(archivo, this.periodo()));
    } catch {
      this.error.set('No se pudo leer el archivo. Verifica que sea un Excel (.xlsx)');
    } finally {
      this.ocupado.set(false);
    }
  }

  protected alternar(hoja: string) {
    const s = new Set(this.excluidas());
    if (!s.delete(hoja)) s.add(hoja);
    this.excluidas.set(s);
  }

  protected importar() {
    this.error.set('');
    this.ocupado.set(true);
    this.api.importar(this.periodo().id, this.elegidas()).subscribe({
      next: (r) => {
        this.resultado.set(r);
        this.ocupado.set(false);
        this.importado.emit();
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.ocupado.set(false);
      },
    });
  }
}
