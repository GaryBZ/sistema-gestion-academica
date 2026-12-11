/** Imagen de la app como PNG; con opacidad baja sirve de marca de agua. null si no se pudo cargar. */
export async function imagenPng(ruta: string, ancho: number, alto: number, opacidad = 1): Promise<string | null> {
  try {
    const img = new Image();
    img.src = ruta;
    await img.decode();
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext('2d')!;
    ctx.globalAlpha = opacidad;
    ctx.drawImage(img, 0, 0, ancho, alto);
    return lienzo.toDataURL('image/png');
  } catch {
    return null; // sin internet y sin caché: el documento sale sin imagen
  }
}

/** Escudo completo muy claro, para el fondo de las hojas. */
export const marcaDeAgua = () => imagenPng('brand/escudo.webp', 481, 600, 0.16);
