import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Curso, EstudianteLista, Marca, Novedad } from '../../core/models';
import { AsistenciaService } from '../../core/services/asistencia.service';
import { Modal } from '../../shared/components/modal/modal';
import { interpretar } from '../../shared/utils/ficha-novedades.util';
import type { Aviso, EstadoCuadro, FichaLeida } from '../../shared/utils/lector-ficha.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { MARCAS } from '../../shared/utils/reportes/ficha-geometria.util';

interface Fila {
  numero: number;
  estudiante: EstudianteLista;
  /** [hora][marca] */
  pintados: boolean[][];
  dudosos: boolean[][];
}

const NOMBRE: Record<Marca['tipo'], string> = { FALTA: 'Falta', FUGA: 'Fuga', COMPORTAMIENTO: 'Comportamiento' };

/** Registra la asistencia a partir de la foto de una ficha impresa. */
@Component({
  selector: 'app-leer-ficha-modal',
  imports: [Modal, DatePipe],
  template: `
    <app-modal titulo="Subir foto de la ficha" subtitulo="Asistencia" ancho="amplio" (cerrar)="cerrar.emit()">
      @switch (paso()) {
        @case ('elegir') {
          <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="btn btn-primary btn-lg cursor-pointer">
                <input #camara class="sr-only" type="file" accept="image/*" capture="environment" (change)="leer(camara)" />
                Tomar foto
              </label>
              <label class="btn btn-secondary btn-lg cursor-pointer">
                <input #galeria class="sr-only" type="file" accept="image/*" (change)="leer(galeria)" />
                Elegir de la galería
              </label>
            </div>
            <div class="rounded-md bg-surface-2 p-4 text-sm">
              <p class="font-semibold">Para que se lea bien</p>
              <ul class="muted mt-1 grid list-disc gap-1 pl-5">
                <li>Pon la hoja plana sobre una mesa, con buena luz y sin flash.</li>
                <li>Que se vean las 4 esquinas negras y el código de arriba a la derecha.</li>
                <li>Toma la foto de frente, desde arriba, y que la hoja llene casi toda la pantalla.</li>
                <li>Los cuadros deben estar bien rellenos, no solo con una X o un visto.</li>
              </ul>
            </div>
            @for (a of avisos(); track $index) {
              <p [class]="a.nivel === 'error' ? 'aviso-error' : 'rounded-md bg-st-atraso-soft px-4 py-2 text-sm text-st-atraso'" role="alert">{{ a.texto }}</p>
            }
          </div>
        }
        @case ('leyendo') {
          <p class="py-10 text-center" role="status">Leyendo la ficha…</p>
        }
        @case ('revisar') {
          @if (leida(); as l) {
            <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <p><b>{{ curso()?.grado }} {{ curso()?.paralelo }}</b> · {{ l.datos.fecha | date: "EEEE d 'de' MMMM" }}</p>
                <button class="btn btn-ghost btn-sm" type="button" (click)="otraFoto()">Tomar otra foto</button>
              </div>

              @for (a of avisos(); track $index) {
                <p [class]="a.nivel === 'error' ? 'aviso-error' : 'rounded-md bg-st-atraso-soft px-4 py-2 text-sm text-st-atraso'" role="alert">{{ a.texto }}</p>
              }

              <details class="rounded-md border border-line">
                <summary class="cursor-pointer px-4 py-2 text-sm font-semibold">Ver cómo se leyó la hoja</summary>
                <img class="w-full" [src]="l.imagen" alt="Cuadrícula de la ficha con los cuadros leídos resaltados" />
                <p class="muted px-4 py-2 text-xs">Azul: pintado · Amarillo: dudoso</p>
              </details>

              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-sm"><b>{{ conMarcas() }}</b> {{ conMarcas() === 1 ? 'estudiante' : 'estudiantes' }} con novedades. Toca un cuadro para corregirlo.</p>
                <label class="flex items-center gap-2 text-sm">
                  <input type="checkbox" [checked]="todos()" (change)="todos.set(!todos())" /> Ver toda la lista
                </label>
              </div>

              <div class="max-h-[50dvh] overflow-auto rounded-md border border-line">
                <table class="w-full text-sm">
                  <thead class="sticky top-0 bg-surface-2 text-xs">
                    <tr>
                      <th class="sticky left-0 z-10 bg-surface-2 px-2 py-1 text-left">Estudiante</th>
                      @for (h of horas(); track h) {
                        <th class="px-1 py-1 text-center" [class.bg-surface-3]="h % 2">{{ h }}.ª</th>
                      }
                    </tr>
                  </thead>
                  <tbody>
                    @for (f of visibles(); track f.estudiante.matricula_id) {
                      <tr class="border-t border-line align-top">
                        <td class="sticky left-0 z-10 min-w-40 bg-surface px-2 py-1.5 shadow-[1px_0_0_var(--color-line)] sm:min-w-48">
                          <span class="muted mr-1 text-xs">{{ f.numero }}</span>{{ f.estudiante.apellidos }} {{ f.estudiante.nombres }}
                          @let r = resultado(f);
                          <div class="mt-1 flex flex-wrap gap-1 text-xs">
                            @for (m of r.marcas; track $index) {
                              <span class="rounded bg-st-falta-soft px-1.5 py-0.5 font-semibold text-st-falta">{{ nombre[m.tipo] }}{{ m.hora ? ' ' + m.hora + '.ª' : '' }}</span>
                            }
                            @for (h of r.atrasos; track h) {
                              <span class="rounded bg-surface-3 px-1.5 py-0.5" title="El atraso todavía no se guarda en el sistema">Atraso {{ h }}.ª</span>
                            }
                          </div>
                          @for (n of r.notas; track $index) { <p class="muted mt-0.5 text-xs">{{ n }}</p> }
                        </td>
                        @for (h of horas(); track h; let n = $index) {
                          <td class="px-1 py-1.5" [class.bg-surface-2]="n % 2 === 0">
                            <div class="flex gap-0.5">
                              @for (m of marcas; track m.letra; let k = $index) {
                                <button type="button" class="size-6 rounded border text-[11px] font-bold sm:size-5"
                                  [class]="claseCuadro(f, n, k)" [attr.aria-pressed]="f.pintados[n][k]"
                                  [attr.aria-label]="m.texto + ', ' + h + '.ª hora'" (click)="alternar(f, n, k)">{{ m.letra }}</button>
                              }
                            </div>
                          </td>
                        }
                      </tr>
                    } @empty {
                      <tr><td class="muted p-4 text-center" [attr.colspan]="horas().length + 1">Nadie tiene marcas en esta ficha.</td></tr>
                    }
                  </tbody>
                </table>
              </div>
              @if (hayAtrasos()) {
                <p class="muted text-xs">Los atrasos se muestran, pero el sistema todavía no los guarda.</p>
              }

              @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }
              <div class="flex justify-end gap-2">
                <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cancelar</button>
                <button class="btn btn-primary" type="button" [disabled]="guardando() || !!bloqueo()" (click)="guardar()">
                  {{ guardando() ? 'Guardando…' : porGuardar() ? 'Guardar ' + porGuardar() + (porGuardar() === 1 ? ' registro' : ' registros') : conMarcas() ? 'Confirmar: ya estaba registrado' : 'Guardar: nadie faltó' }}
                </button>
              </div>
            </div>
          }
        }
      }
    </app-modal>
  `,
})
export class LeerFichaModal {
  readonly cursos = input.required<Curso[]>();
  readonly esAdmin = input.required<boolean>();
  readonly hoy = input.required<string>();
  readonly guardado = output<{ curso_id: number; fecha: string }>();
  readonly cerrar = output<void>();

  private readonly api = inject(AsistenciaService);

  protected readonly marcas = MARCAS;
  protected readonly nombre = NOMBRE;
  protected readonly paso = signal<'elegir' | 'leyendo' | 'revisar'>('elegir');
  protected readonly leida = signal<FichaLeida | null>(null);
  protected readonly avisos = signal<Aviso[]>([]);
  protected readonly filas = signal<Fila[]>([]);
  private readonly existentes = signal<Novedad[]>([]);
  protected readonly todos = signal(false);
  protected readonly guardando = signal(false);
  protected readonly error = signal('');

  protected readonly curso = computed(() => this.cursos().find((c) => c.id === this.leida()?.datos.curso_id));
  protected readonly horas = computed(() => Array.from({ length: this.leida()?.datos.horas ?? 0 }, (_, i) => i + 1));
  private readonly conAlgo = (f: Fila) => f.pintados.flat().some(Boolean) || f.dudosos.flat().some(Boolean);
  protected readonly visibles = computed(() => (this.todos() ? this.filas() : this.filas().filter(this.conAlgo)));
  protected readonly conMarcas = computed(() => this.filas().filter((f) => f.pintados.flat().some(Boolean)).length);
  protected readonly hayAtrasos = computed(() => this.filas().some((f) => this.resultado(f).atrasos.length));

  /** Registros nuevos: lo que ya estaba guardado no se repite. */
  private readonly nuevos = computed(() => {
    const fecha = this.leida()?.datos.fecha;
    return this.filas().flatMap((f) => this.resultado(f).marcas
      .filter((m) => !this.existentes().some((e) => e.matricula_id === f.estudiante.matricula_id && e.fecha === fecha && e.tipo === m.tipo && e.hora === m.hora))
      .map((marca) => ({ matricula_id: f.estudiante.matricula_id, marca })));
  });
  protected readonly porGuardar = computed(() => this.nuevos().length);

  /** Motivo por el que no se puede guardar esta ficha, si lo hay. */
  protected readonly bloqueo = computed(() => this.avisos().find((a) => a.nivel === 'error')?.texto ?? '');

  protected resultado(f: Fila) {
    return interpretar(f.pintados);
  }

  protected claseCuadro(f: Fila, n: number, k: number) {
    if (f.pintados[n][k]) return 'border-primary-700 bg-primary-700 text-white';
    if (f.dudosos[n][k]) return 'border-st-atraso bg-st-atraso-soft text-st-atraso';
    return 'border-line-strong bg-surface text-ink-400';
  }

  protected alternar(f: Fila, n: number, k: number) {
    this.filas.update((filas) => filas.map((x) => {
      if (x !== f) return x;
      const pintados = x.pintados.map((h) => [...h]);
      const dudosos = x.dudosos.map((h) => [...h]);
      pintados[n][k] = !pintados[n][k];
      dudosos[n][k] = false;
      return { ...x, pintados, dudosos };
    }));
  }

  protected otraFoto() {
    this.leida.set(null);
    this.avisos.set([]);
    this.error.set('');
    this.paso.set('elegir');
  }

  protected async leer(entrada: HTMLInputElement) {
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo) return;
    this.paso.set('leyendo');
    this.error.set('');
    try {
      // Se carga aparte: solo lo necesita quien sube fotos
      const { leerFicha } = await import('../../shared/utils/lector-ficha.util');
      const leida = await leerFicha(archivo);
      const { datos } = leida;
      const curso = this.cursos().find((c) => c.id === datos.curso_id);
      if (!curso) {
        throw new Error(this.esAdmin() ? 'La ficha es de un curso que ya no existe.' : 'Esta ficha es de un curso que no tienes asignado.');
      }
      const { estudiantes, novedades } = await firstValueFrom(this.api.obtener(curso.id));
      const avisos = [...leida.avisos];

      if (datos.fecha > this.hoy()) avisos.unshift({ nivel: 'error', texto: 'La ficha es de un día que aún no llega.' });
      else if (!this.esAdmin() && datos.fecha !== this.hoy()) {
        avisos.unshift({ nivel: 'error', texto: 'Solo puedes registrar la ficha de hoy. Para días anteriores, entrégala a Inspección.' });
      }

      const porId = new Map(estudiantes.map((e) => [e.matricula_id, e]));
      const filas: Fila[] = datos.matriculas.flatMap((id, r) => {
        const estudiante = porId.get(id);
        if (!estudiante) return [];
        const de = (estado: EstadoCuadro) => leida.cuadros[r].map((h) => h.map((e) => e === estado));
        return [{ numero: r + 1, estudiante, pintados: de('marcado'), dudosos: de('dudoso') }];
      });
      const retirados = datos.matriculas.length - filas.length;
      if (retirados) avisos.push({ nivel: 'aviso', texto: `${retirados === 1 ? '1 estudiante de la ficha ya no está' : retirados + ' estudiantes de la ficha ya no están'} en el curso: se omite${retirados === 1 ? '' : 'n'}.` });
      const enFicha = new Set(datos.matriculas);
      const nuevos = estudiantes.filter((e) => !enFicha.has(e.matricula_id)).length;
      if (nuevos) avisos.push({ nivel: 'aviso', texto: `${nuevos === 1 ? 'Hay 1 estudiante nuevo que no sale' : 'Hay ' + nuevos + ' estudiantes nuevos que no salen'} en esta ficha: regístralo${nuevos === 1 ? '' : 's'} a mano.` });

      this.existentes.set(novedades.filter((n) => n.fecha === datos.fecha));
      this.leida.set(leida);
      this.avisos.set(avisos);
      this.filas.set(filas);
      this.todos.set(false);
      this.paso.set('revisar');
    } catch (e) {
      const { FotoNoLegible } = await import('../../shared/utils/lector-ficha.util');
      this.avisos.set(e instanceof FotoNoLegible ? e.avisos : [{ nivel: 'error', texto: e instanceof Error && !('status' in e) ? e.message : mensajeError(e) }]);
      this.paso.set('elegir');
    }
  }

  protected async guardar() {
    const datos = this.leida()?.datos;
    if (!datos) return;
    this.guardando.set(true);
    this.error.set('');
    const fallas: string[] = [];
    for (const { matricula_id, marca } of this.nuevos()) {
      try {
        await firstValueFrom(this.api.marcar(matricula_id, datos.fecha, marca, true));
      } catch (e) {
        const f = this.filas().find((x) => x.estudiante.matricula_id === matricula_id);
        fallas.push(`${f?.estudiante.apellidos} ${f?.estudiante.nombres}: ${mensajeError(e)}`);
      }
    }
    try {
      await firstValueFrom(this.api.confirmarLista(datos.curso_id, datos.fecha));
    } catch (e) {
      fallas.push(mensajeError(e));
    }
    this.guardando.set(false);
    if (fallas.length) {
      this.error.set(`No se guardó todo: ${fallas.join(' · ')}`);
      const { novedades } = await firstValueFrom(this.api.obtener(datos.curso_id));
      this.existentes.set(novedades.filter((n) => n.fecha === datos.fecha));
      return;
    }
    this.guardado.emit({ curso_id: datos.curso_id, fecha: datos.fecha });
  }
}
