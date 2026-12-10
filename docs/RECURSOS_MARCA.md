# Recursos de marca

Todo va en `frontend/public/brand/` con estos nombres exactos (los íconos de la app, en
`frontend/public/icons/`). Reemplazar el archivo basta: no hay que tocar código.

| # | Archivo | Qué es | Color y fondo | Tamaño | Dónde se usa | Estado |
|---|---|---|---|---|---|---|
| 1 | `escudo.webp` | **Escudo completo** (pergamino y textos) | A todo color, fondo transparente | 1024 px de alto | Login | Provisional listo |
| 2 | `isotipo.webp` | **Isotipo**: solo el escudo azul/blanco con la antorcha, sin pergamino ni texto | A todo color, fondo transparente | 512 px de alto | Menú, barra móvil, favicon | Provisional listo |
| 3 | `src/assets/images/icono-app.jpeg` | **Isotipo simplificado**: la antorcha dentro del contorno del escudo | Blanco sobre azul `#2849d4` sólido | 2048 × 2048 px | Ícono al instalar la app y favicon (de aquí salen los de `public/icons/`) | Listo |
| 4 | `imagotipo.png` | **Imagotipo** horizontal: isotipo a la izquierda y "Colegio de Bachillerato 6 de Agosto" a la derecha | Isotipo a color, texto azul noche `#141c45`, fondo transparente | 1600 px de ancho | Encabezado de reportes impresos y PDF | **Falta crear** (Fase 4) |

## Por qué así
- **Menú azul oscuro:** el isotipo va a color, no en blanco. Su borde blanco y dorado ya contrasta.
- **Ícono de la app:** en el celular mide menos de 1 cm; la pluma, el libro y las herramientas no
  se distinguen. Por eso se simplifica a la antorcha.
- **Nombre del colegio en el menú:** es texto de la app, no una imagen. No hace falta un logotipo aparte.

## Colores
- Azul principal `#2849d4` · Azul noche `#141c45` · Dorado `#b8892f` · Blanco `#ffffff`
