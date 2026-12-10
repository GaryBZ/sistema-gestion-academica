import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Rol, Usuario } from '../../../../core/models';
import { UsuariosService } from '../../../../core/services/usuarios.service';
import { Modal } from '../../../../shared/components/modal/modal';
import { TitulosForm, crearTitulos } from '../../../../shared/components/titulos-form/titulos-form';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-docente-form',
  imports: [ReactiveFormsModule, Modal, TitulosForm],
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

  protected readonly form = this.fb.group({
    cedula: '',
    nombres: '',
    apellidos: '',
    correo: '',
    telefono: '',
    rol: this.fb.control<Rol>('DOCENTE'),
    cargo: '',
    titulos: crearTitulos(),
  });

  ngOnInit() {
    const u = this.usuario();
    if (!u) return;
    // Antes de patchValue: los FormArray no crean filas por sí solos
    this.form.setControl('titulos', crearTitulos(u.titulos));
    this.form.patchValue({ ...u, correo: u.correo ?? '', telefono: u.telefono ?? '', cargo: u.cargo ?? '' });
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
