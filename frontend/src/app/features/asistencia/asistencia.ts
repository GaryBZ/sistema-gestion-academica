import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, Subject, catchError, concatMap, forkJoin, of, switchMap } from 'rxjs';
import { AsistenciaCurso, ControlDia, Curso, EstudianteLista, HoraClase, Marca, TipoNovedad } from '../../core/models';
import { AsistenciaService } from '../../core/services/asistencia.service';
import { AuthService } from '../../core/services/auth.service';
import { CalendarioService } from '../../core/services/calendario.service';
import { HorariosService } from '../../core/services/horarios.service';
import { PeriodosService } from '../../core/services/periodos.service';
import { ToastService } from '../../core/services/toast.service';
import { ControlListas } from './control';
import { LeerFichaModal } from './leer-ficha-modal';
import { Icono } from '../../shared/components/icono/icono';
import { NOMBRE_ESTADO, VistaCalendario } from '../../shared/utils/calendario.util';
import { hoy, nombreTrimestre, rango } from '../../shared/utils/fecha.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { codigo, horasDe } from '../../shared/utils/novedad.util';
import { sinTildes } from '../../shared/utils/texto.util';

type TipoConHora = Exclude<TipoNovedad, 'FALTA'>;
interface Cambio {
  curso: number;
  matricula: number;
  fecha: string;
  marca: Marca;
  activa: boolean;
}

const clave = (matricula: number, fecha: string) => `${matricula}|${fecha}`;

@Component({
  selector: 'app-asistencia',
  imports: [DatePipe, RouterLink, Icono, ControlListas, LeerFichaModal],
  templateUrl: './asistencia.html',
  styleUrl: './asistencia.css',
})
export class Asistencia {
  private readonly api = inject(AsistenciaService);
  private readonly toast = inject(ToastService);
  private readonly calendarioApi = inject(CalendarioService);

  /** El administrador corrige cualquier día y justifica; el docente registra el día de hoy. */
  protected readonly esAdmin = inject(AuthService).usuario()?.rol === 'ADMIN';
  private readonly yo = inject(AuthService).usuario()?.id;
  private readonly parametros = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly curso = signal<Curso | null>(null);
  protected readonly vista = signal<VistaCalendario | null>(null);
  protected readonly estudiantes = signal<EstudianteLista[] | null>(null);
  /** Marcas por estudiante y día. */
  private readonly marcas = signal<ReadonlyMap<string, Marca[]>>(new Map());
  protected readonly error = signal('');
  protected readonly subiendoFoto = signal(false);

  protected readonly modo = signal<'dia' | 'cuadro' | 'control'>(
    this.esAdmin && this.parametros.get('ver') === 'control' ? 'control' : 'dia',
  );
  protected readonly hoy = hoy();
  protected readonly fecha = signal(this.hoy);
  protected readonly trimestre = signal(1);
  protected readonly busqueda = signal('');
  /** Fila con el selector de horas abierto. */
  protected readonly eligiendo = signal<{ matricula: number; tipo: TipoConHora } | null>(null);

  private readonly horasClase = signal<HoraClase[]>([]);
  /** Horas de clase del nivel del curso. */
  protected readonly horas = computed(() =>
    this.horasClase().filter((h) => h.nivel === this.curso()?.nivel).map((h) => h.numero));
  protected readonly nombreEstado = NOMBRE_ESTADO;
  protected readonly nombreTrimestre = nombreTrimestre;
  protected readonly leyenda = [
    { codigo: 'f', texto: 'Falta', tipo: 'f' },
    { codigo: 'J', texto: 'Justificado', tipo: 'J' },
    { codigo: 'F-h', texto: 'Fuga y hora', tipo: 'F' },
    { codigo: 'C-h', texto: 'Comportamiento y hora', tipo: 'C' },
    { codigo: 'FR', texto: 'Feriado', tipo: 'FR' },
  ];

  private readonly listas = signal<ControlDia['listas']>([]);
  private readonly cambios = new Subject<Cambio>();

  protected readonly hayClases = computed(() => this.vista()?.esLectivo(this.fecha()) ?? false);

  protected readonly editable = computed(() => this.hayClases() && (this.esAdmin || this.fecha() === this.hoy));
  /** Listas confirmadas del curso ese día. */
  protected readonly listasCurso = computed(() => this.listas().filter((l) => l.curso_id === this.curso()?.id));
  protected readonly confirmada = computed(() => this.listasCurso().some((l) => l.usuario_id === this.yo));

  protected readonly filas = computed(() => {
    const texto = sinTildes(this.busqueda());
    return (this.estudiantes() ?? [])
      .map((e, i) => ({ ...e, numero: i + 1, marcas: this.de(e.matricula_id, this.fecha()) }))
      .filter((e) => sinTildes(`${e.apellidos} ${e.nombres}`).includes(texto))
      .map((e) => ({
        ...e,
        falta: e.marcas.some((m) => m.tipo === 'FALTA' && !m.justificada),
        justificada: e.marcas.some((m) => m.justificada),
        fuga: horasDe(e.marcas, 'FUGA'),
        comportamiento: horasDe(e.marcas, 'COMPORTAMIENTO'),
      }));
  });

  protected readonly resumenDia = computed(() => {
    const marcas = (this.estudiantes() ?? []).map((e) => this.de(e.matricula_id, this.fecha()));
    const contar = (f: (m: Marca) => boolean) => marcas.filter((ms) => ms.some(f)).length;
    return {
      asisten: marcas.length - contar((m) => m.tipo === 'FALTA'),
      faltan: contar((m) => m.tipo === 'FALTA'),
      fugas: contar((m) => m.tipo === 'FUGA'),
      comportamiento: contar((m) => m.tipo === 'COMPORTAMIENTO'),
    };
  });

  /** Cuadro del trimestre, igual que la hoja de Excel. */
  protected readonly cuadro = computed(() => {
    const v = this.vista();
    const t = v?.periodo.trimestres.find((x) => x.numero === this.trimestre());
    if (!v || !t) return null;
    const dias = rango(t.fecha_inicio, t.fecha_fin)
      .filter((f) => v.estadoNormal(f) === 'LABORABLE' || v.esLectivo(f))
      .map((fecha) => ({ fecha, lectivo: v.esLectivo(fecha), editable: v.esLectivo(fecha) && (this.esAdmin ? fecha <= this.hoy : fecha === this.hoy) }));
    const meses: { fecha: string; dias: number }[] = [];
    for (const { fecha } of dias) {
      const ultimo = meses.at(-1);
      if (ultimo?.fecha.slice(0, 7) === fecha.slice(0, 7)) ultimo.dias++;
      else meses.push({ fecha, dias: 1 });
    }
    const filas = (this.estudiantes() ?? []).map((e) => {
      const celdas = dias.map((d) => ({ ...d, codigos: d.lectivo ? this.de(e.matricula_id, d.fecha).map(codigo) : [] }));
      const todos = celdas.flatMap((c) => c.codigos);
      const contar = (f: (c: string) => boolean) => todos.filter(f).length;
      return {
        ...e,
        celdas,
        faltas: contar((c) => c === 'f'),
        fugas: contar((c) => c.startsWith('F-')),
        comportamiento: contar((c) => c.startsWith('C-')),
        justificadas: contar((c) => c === 'J'),
      };
    });
    const sumar = (k: 'faltas' | 'fugas' | 'comportamiento' | 'justificadas') => filas.reduce((n, f) => n + f[k], 0);
    return {
      dias, meses, filas,
      totales: [sumar('faltas'), sumar('fugas'), sumar('comportamiento'), sumar('justificadas')],
    };
  });

  constructor() {
    forkJoin([
      inject(PeriodosService).activo().pipe(
        switchMap((p) => forkJoin([of(p), p ? this.calendarioApi.obtener(p.id) : of(null)])),
      ),
      this.api.cursos(),
      inject(HorariosService).horas(),
    ]).subscribe({
      next: ([[periodo, calendario], cursos, horas]) => {
        this.horasClase.set(horas);
        if (periodo && calendario) {
          this.vista.set(new VistaCalendario(periodo, calendario));
          this.trimestre.set((this.vista()!.trimestre(this.hoy) ?? periodo.trimestres.at(-1))?.numero ?? 1);
        }
        this.cursos.set(cursos);
        const pedido = Number(this.parametros.get('curso'));
        if (cursos.length) this.elegirCurso((cursos.find((c) => c.id === pedido) ?? cursos[0]).id);
        this.cargarListas();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });

    // En orden, uno por uno: así dos toques seguidos no llegan al revés
    this.cambios
      .pipe(
        concatMap((c) =>
          this.api.marcar(c.matricula, c.fecha, c.marca, c.activa).pipe(
            catchError((e) => {
              this.toast.mostrar(mensajeError(e));
              if (this.curso()?.id === c.curso) this.cargar();
              return EMPTY;
            }),
          ),
        ),
        // Sin takeUntilDestroyed: al salir de la pantalla se termina de guardar lo pendiente
      )
      .subscribe();
    inject(DestroyRef).onDestroy(() => this.cambios.complete());
  }

  protected elegirCurso(id: number) {
    this.curso.set(this.cursos()!.find((c) => c.id === id)!);
    this.estudiantes.set(null);
    this.eligiendo.set(null);
    this.cargar();
  }

  private cargar() {
    const id = this.curso()!.id;
    this.api.obtener(id).subscribe({
      next: (a) => {
        // Si entretanto se eligió otro curso, esta respuesta ya no aplica
        if (id === this.curso()?.id) this.recibir(a);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  private recibir({ estudiantes, novedades }: AsistenciaCurso) {
    const mapa = new Map<string, Marca[]>();
    for (const { matricula_id, fecha, ...marca } of novedades) {
      const k = clave(matricula_id, fecha);
      mapa.set(k, [...(mapa.get(k) ?? []), marca]);
    }
    this.marcas.set(mapa);
    this.estudiantes.set(estudiantes);
  }

  private de(matricula: number, fecha: string): Marca[] {
    return this.marcas().get(clave(matricula, fecha)) ?? [];
  }

  protected elegirFecha(fecha: string) {
    if (!fecha || fecha > this.hoy) return;
    this.fecha.set(fecha);
    this.eligiendo.set(null);
    this.cargarListas();
  }

  private cargarListas() {
    const fecha = this.fecha();
    this.listas.set([]);
    this.api.control(fecha).subscribe({
      next: (c) => {
        if (fecha === this.fecha()) this.listas.set(c.listas);
      },
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }

  /** Deja constancia de que la lista se tomó, aunque nadie haya faltado. */
  protected confirmarLista() {
    this.api.confirmarLista(this.curso()!.id, this.fecha()).subscribe({
      next: () => {
        this.toast.mostrar('Lista guardada');
        this.cargarListas();
      },
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }

  /** Tras guardar una ficha, muestra el curso y el día que se registraron. */
  protected fichaGuardada({ curso_id, fecha }: { curso_id: number; fecha: string }) {
    this.subiendoFoto.set(false);
    this.toast.mostrar('Ficha registrada');
    this.modo.set('dia');
    this.fecha.set(fecha);
    this.elegirCurso(curso_id);
    this.cargarListas();
  }

  protected ver(modo: 'dia' | 'cuadro' | 'control') {
    // En Control se pudieron justificar faltas
    if (this.modo() === 'control') this.cargar();
    this.modo.set(modo);
  }

  protected abrirCurso(id: number) {
    this.elegirCurso(id);
    this.busqueda.set('');
    this.modo.set('dia');
  }

  /** Salta al día con clases anterior o siguiente. */
  protected moverDia(paso: 1 | -1) {
    const v = this.vista()!;
    const { fecha_inicio, fecha_fin } = v.periodo;
    const dias = paso < 0 ? rango(fecha_inicio, this.fecha()).slice(0, -1).reverse() : rango(this.fecha(), this.hoy < fecha_fin ? this.hoy : fecha_fin).slice(1);
    const destino = dias.find((d) => v.esLectivo(d));
    if (destino) this.elegirFecha(destino);
  }

  protected abrirDia(fecha: string, e: EstudianteLista) {
    this.elegirFecha(fecha);
    this.busqueda.set(`${e.apellidos} ${e.nombres}`);
    this.modo.set('dia');
  }

  // --- Registro ---

  /** Falta o justificado: ocupan todo el día. Tocar de nuevo lo quita. */
  protected marcarFalta(matricula: number, justificada: boolean) {
    const actual = this.de(matricula, this.fecha()).find((m) => m.tipo === 'FALTA');
    const quitar = actual?.justificada === justificada;
    this.eligiendo.set(null);
    this.guardar(matricula, { tipo: 'FALTA', hora: null, justificada }, !quitar);
  }

  protected abrirHoras(matricula: number, tipo: TipoConHora) {
    const abierto = this.eligiendo();
    this.eligiendo.set(abierto?.matricula === matricula && abierto.tipo === tipo ? null : { matricula, tipo });
  }

  protected alternarHora(matricula: number, tipo: TipoConHora, hora: number) {
    const esta = this.de(matricula, this.fecha()).some((m) => m.tipo === tipo && m.hora === hora);
    this.guardar(matricula, { tipo, hora, justificada: false }, !esta);
  }

  private guardar(matricula: number, marca: Marca, activa: boolean) {
    const fecha = this.fecha();
    const otras = this.de(matricula, fecha).filter((m) => m.tipo !== marca.tipo || m.hora !== marca.hora);
    const marcas = activa ? [...otras, marca].sort((a, b) => (a.hora ?? 0) - (b.hora ?? 0)) : otras;
    this.marcas.update((m) => new Map(m).set(clave(matricula, fecha), marcas));
    this.cambios.next({ curso: this.curso()!.id, matricula, fecha, marca, activa });
  }
}
