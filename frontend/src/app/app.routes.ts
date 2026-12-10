import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { rolGuard, sesionGuard } from './core/guards/auth.guard';
import { AuthService } from './core/services/auth.service';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Ingresar · SGA 6 de Agosto',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'cambiar-clave',
    title: 'Cambiar contraseña · SGA 6 de Agosto',
    canActivate: [sesionGuard],
    loadComponent: () => import('./features/auth/cambiar-clave/cambiar-clave').then((m) => m.CambiarClave),
  },
  {
    path: '',
    canActivate: [sesionGuard],
    loadComponent: () => import('./layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: 'admin',
        canActivate: [rolGuard('ADMIN')],
        children: [
          {
            path: '',
            title: 'Inicio · SGA 6 de Agosto',
            loadComponent: () => import('./features/admin/dashboard/dashboard').then((m) => m.Dashboard),
          },
          {
            path: 'cursos',
            title: 'Cursos · SGA 6 de Agosto',
            loadComponent: () => import('./features/admin/cursos/curso-list/curso-list').then((m) => m.CursoList),
          },
          {
            path: 'personal',
            title: 'Personal · SGA 6 de Agosto',
            loadComponent: () =>
              import('./features/admin/docentes/docente-list/docente-list').then((m) => m.DocenteList),
          },
          {
            path: 'calendario',
            title: 'Calendario · SGA 6 de Agosto',
            loadComponent: () =>
              import('./features/admin/calendario/calendario-view/calendario-view').then((m) => m.CalendarioView),
          },
          {
            path: 'periodos',
            title: 'Periodos · SGA 6 de Agosto',
            loadComponent: () =>
              import('./features/admin/periodos/periodo-list/periodo-list').then((m) => m.PeriodoList),
          },
        ],
      },
      {
        path: 'docente',
        title: 'Inicio · SGA 6 de Agosto',
        canActivate: [rolGuard('DOCENTE')],
        loadComponent: () => import('./features/docente/inicio/inicio').then((m) => m.Inicio),
      },
      {
        path: 'mi-cuenta',
        title: 'Mi cuenta · SGA 6 de Agosto',
        loadComponent: () => import('./features/cuenta/cuenta').then((m) => m.Cuenta),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => inject(Router).parseUrl(inject(AuthService).rutaInicio()),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
