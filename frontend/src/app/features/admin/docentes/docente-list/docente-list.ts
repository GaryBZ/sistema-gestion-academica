import { Component, computed, inject, signal } from '@angular/core';
import { Usuario } from '../../../../core/models';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { UsuariosService } from '../../../../core/services/usuarios.service';
import { Icono } from '../../../../shared/components/icono/icono';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';
import { AsignacionesModal } from '../asignaciones-modal/asignaciones-modal';
import { DocenteForm } from '../docente-form/docente-form';

@Component({
  selector: 'app-docente-list',
  imports: [Icono, DocenteForm, AsignacionesModal],
  templateUrl: './docente-list.html',
})
export class DocenteList {
  private readonly api = inject(UsuariosService);
  private readonly toast = inject(ToastService);
  protected readonly yo = inject(AuthService).usuario;

  protected readonly usuarios = signal<Usuario[] | null>(null);
  protected readonly error = signal('');
  protected readonly busqueda = signal('');
  protected readonly rol = signal('');
  /** undefined = formulario cerrado; null = nuevo. */
  protected readonly editando = signal<Usuario | null | undefined>(undefined);

  protected readonly asignando = signal<Usuario | null>(null);

  protected readonly visibles = computed(() => {
    const q = normalizar(this.busqueda());
    return (this.usuarios() ?? []).filter(
      (u) =>
        (!this.rol() || u.rol === this.rol()) &&
        normalizar(`${u.apellidos} ${u.nombres} ${u.cedula}`).includes(q),
    );
  });

  constructor() {
    this.cargar();
  }

  protected cargar() {
    this.api.listar().subscribe({
      next: (u) => this.usuarios.set(u),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardado() {
    this.editando.set(undefined);
    this.toast.mostrar('Cambios guardados');
    this.cargar();
  }

  protected cambiarEstado(u: Usuario) {
    if (u.activo && !confirm(`¿Desactivar a ${u.nombres} ${u.apellidos}? Ya no podrá ingresar al sistema.`)) return;
    this.api.cambiarEstado(u.id, !u.activo).subscribe({
      next: () => this.cargar(),
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }

  protected restablecer(u: Usuario) {
    if (!confirm(`La contraseña de ${u.nombres} ${u.apellidos} volverá a ser su cédula. ¿Continuar?`)) return;
    this.api.restablecerClave(u.id).subscribe({
      next: (r) => {
        this.toast.mostrar(r.mensaje);
        this.cargar();
      },
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}

/** Para buscar sin importar tildes ni mayúsculas. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
