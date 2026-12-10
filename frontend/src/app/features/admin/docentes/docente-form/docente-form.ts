import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Rol, Usuario } from '../../../../core/models';
import { UsuariosService } from '../../../../core/services/usuarios.service';
import { Icono } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

type TituloForm = FormGroup<{ nivel: FormControl<string>; titulo: FormControl<string> }>;

@Component({
  selector: 'app-docente-form',
  imports: [ReactiveFormsModule, Modal, Icono],
  templateUrl: './docente-form.html',
})
export class DocenteForm implements OnInit {
  /** null = nuevo. */
  readonly usuario = input.required<Usuario | null>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(UsuariosService);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);
  protected readonly niveles = ['Bachillerato', 'Técnico / Tecnológico', 'Tercer Nivel', 'Cuarto Nivel'];

  protected readonly titulos: FormArray<TituloForm> = this.fb.array<TituloForm>([]);
  protected readonly form = this.fb.group({
    cedula: '',
    nombres: '',
    apellidos: '',
    correo: '',
    telefono: '',
    rol: this.fb.control<Rol>('DOCENTE'),
    cargo: '',
    titulos: this.titulos,
  });

  ngOnInit() {
    const u = this.usuario();
    if (!u) return;
    u.titulos.forEach((t) => this.agregarTitulo(t.nivel, t.titulo));
    this.form.patchValue({ ...u, correo: u.correo ?? '', telefono: u.telefono ?? '', cargo: u.cargo ?? '' });
  }

  protected agregarTitulo(nivel = 'Tercer Nivel', titulo = '') {
    this.titulos.push(this.fb.group({ nivel, titulo }));
  }

  protected guardar() {
    this.error.set('');
    this.enviando.set(true);
    this.api.guardar(this.usuario()?.id ?? null, this.form.getRawValue()).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
