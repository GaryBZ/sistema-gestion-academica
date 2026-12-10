import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Curso, CursoDatos, Especialidad, Nivel, Usuario } from '../../../../core/models';
import { CursosService } from '../../../../core/services/cursos.service';
import { UsuariosService } from '../../../../core/services/usuarios.service';
import { Modal } from '../../../../shared/components/modal/modal';
import { ESPECIALIDADES } from '../../../../shared/utils/curso.util';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

const OFERTA: Record<Nivel, { grados: string[]; especialidades: Especialidad[] }> = {
  EGB: { grados: ['8vo', '9no', '10mo'], especialidades: ['GENERAL'] },
  BGU: { grados: ['1ro', '2do', '3ro'], especialidades: ['CIENCIAS', 'TECNICO'] },
};

@Component({
  selector: 'app-curso-form',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './curso-form.html',
})
export class CursoForm implements OnInit {
  /** null = nuevo. */
  readonly curso = input.required<Curso | null>();
  readonly periodoId = input.required<number>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(CursosService);
  private readonly usuariosApi = inject(UsuariosService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected readonly tutores = signal<Pick<Usuario, 'id' | 'nombres' | 'apellidos'>[]>([]);
  protected readonly nombreEspecialidad = ESPECIALIDADES;

  protected readonly form = this.fb.group({
    nivel: this.fb.control<Nivel>('EGB'),
    grado: '8vo',
    especialidad: this.fb.control<Especialidad>('GENERAL'),
    figura_profesional: '',
    paralelo: 'A',
    tutor_id: this.fb.control<number | null>(null),
  });

  private readonly nivel = signal<Nivel>('EGB');
  protected readonly oferta = computed(() => OFERTA[this.nivel()]);

  ngOnInit() {
    const c = this.curso();
    if (c) {
      this.nivel.set(c.nivel);
      this.form.patchValue({ ...c, figura_profesional: c.figura_profesional ?? '' });
      // Se muestra aunque el docente ya no esté activo, para no perderlo al guardar
      if (c.tutor_id) this.tutores.set([{ id: c.tutor_id, apellidos: c.tutor ?? '', nombres: '' }]);
    }
    // Al cambiar de nivel, pone un grado y especialidad válidos
    this.form.controls.nivel.valueChanges.subscribe((n) => {
      this.nivel.set(n);
      this.form.patchValue({ grado: OFERTA[n].grados[0], especialidad: OFERTA[n].especialidades[0] });
    });
    this.usuariosApi.listar('DOCENTE').subscribe({
      next: (docentes) =>
        this.tutores.update((previo) => {
          const activos = docentes.filter((u) => u.activo);
          return [...previo.filter((p) => !activos.some((a) => a.id === p.id)), ...activos];
        }),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardar() {
    const datos: CursoDatos = this.form.getRawValue();
    const c = this.curso();
    this.error.set('');
    this.enviando.set(true);
    (c ? this.api.actualizar(c.id, datos) : this.api.crear(this.periodoId(), datos)).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
