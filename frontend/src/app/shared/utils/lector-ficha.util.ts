import jsQR from 'jsqr';
import {
  CENTROS_ESQUINAS, DatosFicha, ESQUINA, HOJA, MARCAS, QR, Rect, disposicion, leerCodigoFicha,
} from './reportes/ficha-geometria.util';

/**
 * Lee la foto de una ficha de asistencia: el código QR dice de qué curso y día
 * es, los cuadros negros de las esquinas permiten enderezar la hoja y luego se
 * mide qué tan oscuro está cada cuadro. Todo ocurre en el navegador.
 */

export interface Aviso { nivel: 'error' | 'aviso'; texto: string }

/** La foto no se puede leer; los avisos dicen cómo tomarla de nuevo. */
export class FotoNoLegible extends Error {
  constructor(readonly avisos: Aviso[]) {
    super(avisos[0]?.texto ?? 'No se pudo leer la foto');
  }
}

export type EstadoCuadro = 'marcado' | 'dudoso' | 'vacio';

export interface FichaLeida {
  datos: DatosFicha;
  /** [fila][hora][marca], con filas y horas desde 0 y las marcas en el orden de MARCAS. */
  cuadros: EstadoCuadro[][][];
  avisos: Aviso[];
  /** La cuadrícula enderezada, para que se pueda comparar con lo leído. */
  imagen: string;
}

/** Píxeles por milímetro de la hoja enderezada. */
const RESOLUCION = 4;
/** Lado máximo con el que se procesa la foto. */
const LADO_MAXIMO = 2400;
/** Por debajo de esta fracción del blanco del papel, el cuadro está pintado. */
const UMBRAL_MARCADO = 0.62;
const UMBRAL_DUDOSO = 0.8;

type Punto = [number, number];
type Homografia = number[];

interface Imagen { ancho: number; alto: number; gris: Uint8ClampedArray; lienzo: HTMLCanvasElement }

const error = (texto: string): Aviso => ({ nivel: 'error', texto });
const aviso = (texto: string): Aviso => ({ nivel: 'aviso', texto });

export async function leerFicha(archivo: Blob): Promise<FichaLeida> {
  const img = await abrir(archivo);
  const avisos: Aviso[] = [];

  if (Math.min(img.ancho, img.alto) < 700) {
    throw new FotoNoLegible([error('La foto tiene muy poca resolución. Tómala con la cámara del celular, no una captura de pantalla.')]);
  }

  // 1. Código QR: curso, fecha y estudiantes
  const qr = buscarQr(img);
  if (!qr) throw new FotoNoLegible(sinCodigo(img));
  const datos = leerCodigoFicha(qr.texto);
  if (!datos) {
    throw new FotoNoLegible([error(qr.texto.startsWith('SGA')
      ? 'Esta ficha se imprimió con una versión anterior. Descárgala de nuevo desde Horarios → Control docente.'
      : 'El código de la foto no es de una ficha de asistencia de esta app.')]);
  }
  const pxmmQr = lado(qr.esquinas) / QR.lado;

  // 2. Las cuatro esquinas negras, ubicadas a partir del código
  const desdeQr = homografia(esquinasQr(), qr.esquinas);
  const candidatos = cuadrosNegros(img, pxmmQr);
  const nombres = ['de arriba a la izquierda', 'de arriba a la derecha', 'de abajo a la derecha', 'de abajo a la izquierda'];
  const usados = new Set<number>();
  const esquinas: (Punto | null)[] = CENTROS_ESQUINAS.map(([x, y]) => {
    const previsto = aplicar(desdeQr, x, y);
    let mejor = -1;
    let distancia = 45 * pxmmQr;
    candidatos.forEach((c, i) => {
      const d = Math.hypot(c[0] - previsto[0], c[1] - previsto[1]);
      if (d < distancia && !usados.has(i)) [mejor, distancia] = [i, d];
    });
    if (mejor < 0) return null;
    usados.add(mejor);
    return candidatos[mejor];
  });
  // Con la foto muy inclinada las esquinas caen lejos de lo previsto: se toma
  // la mancha más alejada del centro en esa dirección. Si se equivoca, la
  // comprobación con el código lo detecta más abajo.
  const centro = aplicar(desdeQr, HOJA.ancho / 2, HOJA.alto / 2);
  esquinas.forEach((e, i) => {
    if (e) return;
    const [px, py] = aplicar(desdeQr, ...CENTROS_ESQUINAS[i]);
    const dx = px - centro[0], dy = py - centro[1];
    let mejor = -1, alcance = 0.5 * (dx * dx + dy * dy);
    candidatos.forEach((c, j) => {
      const p = (c[0] - centro[0]) * dx + (c[1] - centro[1]) * dy;
      if (p > alcance && !usados.has(j)) [mejor, alcance] = [j, p];
    });
    if (mejor >= 0) {
      usados.add(mejor);
      esquinas[i] = candidatos[mejor];
    }
  });
  const faltan = esquinas.flatMap((e, i) => (e ? [] : [nombres[i]]));
  if (faltan.length) {
    throw new FotoNoLegible([
      error(faltan.length === 1
        ? `No se ve el cuadro negro ${faltan[0]}.`
        : `No se ven ${faltan.length} de los cuadros negros de las esquinas.`),
      aviso('Aleja un poco el celular para que entre toda la hoja, con sus 4 esquinas negras.'),
      aviso('No tapes las esquinas con los dedos ni con otra hoja.'),
    ]);
  }
  const puntos = esquinas as Punto[];
  const H = homografia(CENTROS_ESQUINAS, puntos);

  // El código tiene que caer donde lo dicen las esquinas
  const desvio = Math.max(...esquinasQr().map(([x, y], i) => {
    const p = aplicar(H, x, y);
    return Math.hypot(p[0] - qr.esquinas[i][0], p[1] - qr.esquinas[i][1]);
  })) / pxmmQr;
  if (desvio > 6) {
    throw new FotoNoLegible([
      error('No se pudo enderezar la hoja.'),
      aviso('Ponla plana sobre una mesa, sin dobleces, y toma la foto de frente.'),
    ]);
  }

  // 3. Tamaño y ángulo de la hoja en la foto
  const [a, b, c, d] = puntos;
  const lados = [dist(a, b), dist(d, c), dist(a, d), dist(b, c)];
  const anchoMm = CENTROS_ESQUINAS[1][0] - CENTROS_ESQUINAS[0][0];
  const altoMm = CENTROS_ESQUINAS[3][1] - CENTROS_ESQUINAS[0][1];
  const pxmm = Math.min(lados[0] / anchoMm, lados[1] / anchoMm, lados[2] / altoMm, lados[3] / altoMm);
  const g = disposicion(datos.matriculas.length, datos.horas);
  if (pxmm < 2) {
    throw new FotoNoLegible([
      error('La hoja se ve muy pequeña en la foto.'),
      aviso('Toma la foto más de cerca: que la hoja llene casi toda la pantalla.'),
    ]);
  }
  if (pxmm * Math.min(g.celda, g.fila) < 9) avisos.push(aviso('Los cuadros se ven pequeños. Si algo sale mal, toma la foto más de cerca.'));
  if (Math.max(lados[0] / lados[1], lados[1] / lados[0], lados[2] / lados[3], lados[3] / lados[2]) > 1.45) {
    avisos.push(aviso('La foto está muy inclinada. Para la próxima, tómala desde arriba, de frente a la hoja.'));
  }

  // 4. Hoja enderezada y calidad de la imagen
  const hoja = enderezar(img, H, pxmm);
  const tabla: Rect = { x: g.x, y: g.inicio, ancho: g.util, alto: g.encabezado + g.fila * datos.matriculas.length };

  const medidas = medirCuadros(hoja, datos, g);
  const papel = medidas.papel;
  if (papel < 55) {
    throw new FotoNoLegible([
      error('La foto está muy oscura.'),
      aviso('Toma la foto con más luz, por ejemplo cerca de una ventana.'),
    ]);
  }
  if (papel < 95) avisos.push(aviso('Hay poca luz. Si algo sale mal, toma la foto en un lugar más iluminado.'));

  const nitidez = medirNitidez(hoja, tabla, papel);
  if (nitidez < 0.035) {
    throw new FotoNoLegible([
      error('La foto se ve borrosa.'),
      aviso('Sostén el celular quieto, toca la pantalla sobre la hoja para enfocar y espera un segundo antes de tomarla.'),
    ]);
  }
  if (nitidez < 0.08) avisos.push(aviso('La foto se ve un poco borrosa. Revisa bien lo leído antes de guardar.'));

  if (medidas.sombra < 0.6) avisos.push(aviso('Hay sombras sobre la hoja. Evita que el celular o tu mano le tapen la luz.'));
  if (reflejo(hoja, tabla) > 0.12) avisos.push(aviso('Hay un reflejo de luz sobre la hoja. Apaga el flash o cambia de ángulo.'));
  if (!alineada(hoja, g, tabla)) {
    avisos.push(aviso('La hoja parece doblada o curva. Ponla plana sobre una mesa para que se lea mejor.'));
  }

  const dudosos = medidas.cuadros.flat(2).filter((e) => e === 'dudoso').length;
  if (dudosos) {
    avisos.push(aviso(dudosos === 1
      ? 'Hay 1 cuadro dudoso, en amarillo: revísalo.'
      : `Hay ${dudosos} cuadros dudosos, en amarillo: revísalos.`));
  }

  return { datos, cuadros: medidas.cuadros, avisos, imagen: dibujar(hoja, tabla, g, medidas.cuadros) };
}

// --- Imagen ---

async function abrir(archivo: Blob): Promise<Imagen> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    throw new FotoNoLegible([error('No se pudo abrir la imagen. Usa una foto en formato JPG o PNG.')]);
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(bmp.width, bmp.height));
  const ancho = Math.round(bmp.width * escala);
  const alto = Math.round(bmp.height * escala);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, ancho, alto);
  bmp.close();
  const rgba = ctx.getImageData(0, 0, ancho, alto).data;
  const gris = new Uint8ClampedArray(ancho * alto);
  for (let i = 0, j = 0; i < gris.length; i++, j += 4) gris[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return { ancho, alto, gris, lienzo };
}

/** Busca el código a tamaño completo y, si no aparece, más pequeño. */
function buscarQr(img: Imagen): { texto: string; esquinas: Punto[] } | null {
  for (const escala of [1, 0.6, 0.4]) {
    const ancho = Math.round(img.ancho * escala);
    const alto = Math.round(img.alto * escala);
    let datos: ImageData;
    if (escala === 1) {
      datos = img.lienzo.getContext('2d')!.getImageData(0, 0, ancho, alto);
    } else {
      const c = document.createElement('canvas');
      c.width = ancho;
      c.height = alto;
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img.lienzo, 0, 0, ancho, alto);
      datos = ctx.getImageData(0, 0, ancho, alto);
    }
    const r = jsQR(datos.data, ancho, alto, { inversionAttempts: 'dontInvert' });
    if (r?.data) {
      const l = r.location;
      return {
        texto: r.data,
        esquinas: [l.topLeftCorner, l.topRightCorner, l.bottomRightCorner, l.bottomLeftCorner]
          .map((p) => [p.x / escala, p.y / escala] as Punto),
      };
    }
  }
  return null;
}

/** Qué decir cuando no aparece el código, según cómo se ve la foto. */
function sinCodigo(img: Imagen): Aviso[] {
  let suma = 0;
  for (let i = 0; i < img.gris.length; i += 7) suma += img.gris[i];
  const brillo = suma / Math.ceil(img.gris.length / 7);
  if (borrosa(img)) {
    return [
      error('La foto se ve borrosa y no se puede leer el código.'),
      aviso('Sostén el celular quieto, toca la pantalla sobre la hoja para enfocar y espera un segundo antes de tomarla.'),
    ];
  }
  const avisos = [error('No se encontró el código QR de la ficha (arriba a la derecha).')];
  if (brillo < 70) avisos.push(aviso('La foto está muy oscura: tómala con más luz.'));
  avisos.push(
    aviso('Que entre toda la hoja en la foto y el código se vea nítido.'),
    aviso('Si la hoja se ve pequeña, acércate un poco más.'),
    aviso('Evita reflejos del flash o de la luz sobre el código.'),
  );
  return avisos;
}

/**
 * Borrosa si hasta los bordes más marcados de la foto (las esquinas negras,
 * el código) pasan de oscuro a claro de forma gradual. Se mide a un tamaño
 * fijo para que no dependa de la cámara.
 */
function borrosa(img: Imagen): boolean {
  const escala = Math.min(1, 1200 / Math.max(img.ancho, img.alto));
  const w = Math.round(img.ancho * escala), h = Math.round(img.alto * escala);
  const g = reducir(img, w, h);
  const pendientes: number[] = [];
  const tonos: number[] = [];
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x;
      pendientes.push(Math.max(Math.abs(g[i + 1] - g[i - 1]), Math.abs(g[i + w] - g[i - w])) / 2);
      tonos.push(g[i]);
    }
  }
  pendientes.sort((a, b) => a - b);
  tonos.sort((a, b) => a - b);
  const contraste = tonos[Math.floor(tonos.length * 0.98)] - tonos[Math.floor(tonos.length * 0.02)];
  const pendiente = pendientes[Math.floor(pendientes.length * 0.998)];
  return contraste > 0 && pendiente / contraste < UMBRAL_BORROSA;
}
/** Fracción del contraste que sube de un píxel al siguiente en el borde más nítido. */
const UMBRAL_BORROSA = 0.33;

const esquinasQr = (): Punto[] => [[QR.x, QR.y], [QR.x + QR.lado, QR.y], [QR.x + QR.lado, QR.y + QR.lado], [QR.x, QR.y + QR.lado]];
const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lado = (p: Punto[]) => (dist(p[0], p[1]) + dist(p[1], p[2]) + dist(p[2], p[3]) + dist(p[3], p[0])) / 4;

/**
 * Manchas negras, macizas y casi cuadradas del tamaño de las esquinas.
 * Devuelve sus centros en píxeles de la foto.
 */
function cuadrosNegros(img: Imagen, pxmm: number): Punto[] {
  // Se trabaja a unos 3 px por mm: sobra para cuadros de 6 mm
  const f = Math.min(1, 3 / pxmm);
  const w = Math.max(1, Math.round(img.ancho * f));
  const h = Math.max(1, Math.round(img.alto * f));
  const gris = reducir(img, w, h);
  const escala = pxmm * f;

  // Umbral según la luz de alrededor: aguanta sombras y luz despareja
  const integral = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let fila = 0;
    for (let x = 0; x < w; x++) {
      fila += gris[y * w + x];
      integral[(y + 1) * (w + 1) + x + 1] = integral[y * (w + 1) + x + 1] + fila;
    }
  }
  // Ventana amplia: en fotos inclinadas una esquina puede verse el doble de grande
  const r = Math.max(6, Math.round(20 * escala));
  const negro = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const suma = integral[y1 * (w + 1) + x1] - integral[y0 * (w + 1) + x1] - integral[y1 * (w + 1) + x0] + integral[y0 * (w + 1) + x0];
      negro[y * w + x] = gris[y * w + x] < 0.6 * (suma / ((y1 - y0) * (x1 - x0))) ? 1 : 0;
    }
  }

  // Manchas conectadas (dos pasadas con unión de etiquetas)
  const etiqueta = new Int32Array(w * h);
  const padre: number[] = [0];
  const raiz = (i: number): number => {
    while (padre[i] !== i) i = padre[i] = padre[padre[i]];
    return i;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!negro[i]) continue;
      const izq = x ? etiqueta[i - 1] : 0;
      const arr = y ? etiqueta[i - w] : 0;
      if (!izq && !arr) {
        padre.push(padre.length);
        etiqueta[i] = padre.length - 1;
      } else if (izq && arr) {
        const a = raiz(izq), b = raiz(arr);
        etiqueta[i] = Math.min(a, b);
        padre[Math.max(a, b)] = Math.min(a, b);
      } else {
        etiqueta[i] = izq || arr;
      }
    }
  }
  const manchas = new Map<number, { n: number; sx: number; sy: number; x0: number; x1: number; y0: number; y1: number }>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const e = etiqueta[y * w + x];
      if (!e) continue;
      const k = raiz(e);
      const m = manchas.get(k);
      if (m) {
        m.n++; m.sx += x; m.sy += y;
        if (x < m.x0) m.x0 = x; if (x > m.x1) m.x1 = x;
        if (y < m.y0) m.y0 = y; if (y > m.y1) m.y1 = y;
      } else {
        manchas.set(k, { n: 1, sx: x, sy: y, x0: x, x1: x, y0: y, y1: y });
      }
    }
  }

  const esperado = ESQUINA.lado * escala;
  const centros: Punto[] = [];
  for (const m of manchas.values()) {
    const bw = m.x1 - m.x0 + 1, bh = m.y1 - m.y0 + 1;
    const ok = bw > 0.4 * esperado && bh > 0.4 * esperado && bw < 3.5 * esperado && bh < 3.5 * esperado
      && Math.max(bw / bh, bh / bw) < 1.8
      && m.n > 0.6 * bw * bh
      && m.n > 0.2 * esperado * esperado;
    if (ok) centros.push([(m.sx / m.n + 0.5) / f, (m.sy / m.n + 0.5) / f]);
  }
  return centros;
}

function reducir(img: Imagen, w: number, h: number): Uint8ClampedArray {
  if (w === img.ancho && h === img.alto) return img.gris;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.lienzo, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const gris = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < gris.length; i++, j += 4) gris[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  return gris;
}

// --- Geometría ---

/** Transformación que lleva los 4 puntos `desde` a los 4 puntos `hacia`. */
function homografia(desde: Punto[], hacia: Punto[]): Homografia {
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = desde[i];
    const [u, v] = hacia[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  // Eliminación de Gauss con pivoteo
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let f = c + 1; f < 8; f++) if (Math.abs(A[f][c]) > Math.abs(A[p][c])) p = f;
    [A[c], A[p]] = [A[p], A[c]];
    for (let f = 0; f < 8; f++) {
      if (f === c) continue;
      const k = A[f][c] / A[c][c];
      for (let j = c; j < 9; j++) A[f][j] -= k * A[c][j];
    }
  }
  return [...A.map((fila, i) => fila[8] / fila[i]), 1];
}

function aplicar(H: Homografia, x: number, y: number): Punto {
  const z = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
}

interface Hoja { ancho: number; alto: number; gris: Float32Array }

/** La hoja vista de frente, a RESOLUCION píxeles por milímetro. */
function enderezar(img: Imagen, H: Homografia, pxmm: number): Hoja {
  const ancho = HOJA.ancho * RESOLUCION;
  const alto = HOJA.alto * RESOLUCION;
  const gris = new Float32Array(ancho * alto);
  // Si la foto tiene más detalle, se promedian varios puntos por píxel
  const n = Math.min(3, Math.max(1, Math.round(pxmm / RESOLUCION)));
  const { ancho: w, alto: h, gris: g } = img;
  for (let v = 0; v < alto; v++) {
    for (let u = 0; u < ancho; u++) {
      let suma = 0;
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const [x, y] = aplicar(H, (u + (sx + 0.5) / n) / RESOLUCION, (v + (sy + 0.5) / n) / RESOLUCION);
          const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5);
          if (x0 < 0 || y0 < 0 || x0 + 1 >= w || y0 + 1 >= h) { suma += 255; continue; }
          const fx = x - 0.5 - x0, fy = y - 0.5 - y0;
          const i = y0 * w + x0;
          suma += (g[i] * (1 - fx) + g[i + 1] * fx) * (1 - fy) + (g[i + w] * (1 - fx) + g[i + w + 1] * fx) * fy;
        }
      }
      gris[v * ancho + u] = suma / (n * n);
    }
  }
  return { ancho, alto, gris };
}

function promedio(hoja: Hoja, r: Rect): number {
  const x0 = Math.round(r.x * RESOLUCION), x1 = Math.max(x0 + 1, Math.round((r.x + r.ancho) * RESOLUCION));
  const y0 = Math.round(r.y * RESOLUCION), y1 = Math.max(y0 + 1, Math.round((r.y + r.alto) * RESOLUCION));
  let suma = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) suma += hoja.gris[y * hoja.ancho + x];
  return suma / ((x1 - x0) * (y1 - y0));
}

const mediana = (v: number[]) => {
  const o = [...v].sort((a, b) => a - b);
  return o.length ? o[Math.floor(o.length / 2)] : 0;
};

/**
 * Oscuridad de cada cuadro comparada con el blanco esperado en ese lugar:
 * la mediana de su columna (las horas en gris son más oscuras) corregida por
 * la mediana de su fila (sombras y luz despareja).
 */
function medirCuadros(hoja: Hoja, datos: DatosFicha, g: ReturnType<typeof disposicion>) {
  const filas = datos.matriculas.length;
  const columnas = datos.horas * MARCAS.length;
  const valor: number[][] = [];
  for (let r = 0; r < filas; r++) {
    valor.push([]);
    for (let c = 0; c < columnas; c++) {
      const q = g.cuadro(r, Math.floor(c / MARCAS.length), c % MARCAS.length);
      // Solo el centro: los bordes impresos no cuentan
      valor[r].push(promedio(hoja, { x: q.x + q.ancho * 0.22, y: q.y + q.alto * 0.25, ancho: q.ancho * 0.56, alto: q.alto * 0.5 }));
    }
  }
  const porColumna = Array.from({ length: columnas }, (_, c) => mediana(valor.map((f) => f[c])));
  const porFila = valor.map((f) => mediana(f));
  const papel = mediana(porFila);
  const cuadros: EstadoCuadro[][][] = valor.map((f, r) =>
    Array.from({ length: datos.horas }, (_, n) =>
      MARCAS.map((_, k) => {
        const c = n * MARCAS.length + k;
        const esperado = (porColumna[c] * porFila[r]) / (papel || 1);
        const razon = f[c] / (esperado || 1);
        return razon < UMBRAL_MARCADO ? 'marcado' : razon < UMBRAL_DUDOSO ? 'dudoso' : 'vacio';
      })));
  const luz = porFila.filter((v) => v > 0);
  return { cuadros, papel, sombra: luz.length ? Math.min(...luz) / Math.max(...luz) : 1 };
}

/** Variación de la imagen en la tabla, respecto al blanco del papel. Baja = borrosa. */
function medirNitidez(hoja: Hoja, tabla: Rect, papel: number): number {
  const { ancho, gris } = hoja;
  const x0 = Math.round(tabla.x * RESOLUCION) + 1, x1 = Math.round((tabla.x + tabla.ancho) * RESOLUCION) - 1;
  const y0 = Math.round(tabla.y * RESOLUCION) + 1, y1 = Math.round((tabla.y + tabla.alto) * RESOLUCION) - 1;
  let suma = 0, suma2 = 0, n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * ancho + x;
      const l = 4 * gris[i] - gris[i - 1] - gris[i + 1] - gris[i - ancho] - gris[i + ancho];
      suma += l;
      suma2 += l * l;
      n++;
    }
  }
  if (!n) return 0;
  return Math.sqrt(Math.max(0, suma2 / n - (suma / n) ** 2)) / (papel || 1);
}

/** Fracción de la tabla quemada por un reflejo. */
function reflejo(hoja: Hoja, tabla: Rect): number {
  const x0 = Math.round(tabla.x * RESOLUCION), x1 = Math.round((tabla.x + tabla.ancho) * RESOLUCION);
  const y0 = Math.round(tabla.y * RESOLUCION), y1 = Math.round((tabla.y + tabla.alto) * RESOLUCION);
  let quemados = 0, n = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = x0; x < x1; x += 2) {
      if (hoja.gris[y * hoja.ancho + x] >= 250) quemados++;
      n++;
    }
  }
  return n ? quemados / n : 0;
}

/**
 * Comprueba que las líneas gruesas entre horas estén donde deben, arriba, al
 * medio y abajo de la tabla. Si no, la hoja estaba doblada o curva.
 */
function alineada(hoja: Hoja, g: ReturnType<typeof disposicion>, tabla: Rect): boolean {
  const franjas = [0.15, 0.5, 0.85].map((p) => tabla.y + g.encabezado + (tabla.alto - g.encabezado) * p);
  for (let n = 0; n <= g.horas; n++) {
    for (const y of franjas) {
      let mejor = 0, minimo = Infinity;
      for (let dx = -2; dx <= 2; dx += 1 / RESOLUCION) {
        const v = promedio(hoja, { x: g.xHora(n) + dx - 0.125, y: y - 2, ancho: 0.25, alto: 4 });
        if (v < minimo) [minimo, mejor] = [v, dx];
      }
      if (Math.abs(mejor) > 1.2) return false;
    }
  }
  return true;
}

/** La tabla enderezada, con lo pintado en azul y lo dudoso en amarillo. */
function dibujar(hoja: Hoja, tabla: Rect, g: ReturnType<typeof disposicion>, cuadros: EstadoCuadro[][][]): string {
  const margen = 2;
  const x0 = Math.round((tabla.x - margen) * RESOLUCION), y0 = Math.round((tabla.y - margen) * RESOLUCION);
  const ancho = Math.round((tabla.ancho + margen * 2) * RESOLUCION), alto = Math.round((tabla.alto + margen * 2) * RESOLUCION);
  const c = document.createElement('canvas');
  c.width = ancho;
  c.height = alto;
  const ctx = c.getContext('2d')!;
  const datos = ctx.createImageData(ancho, alto);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const v = hoja.gris[(y + y0) * hoja.ancho + x + x0] ?? 255;
      const j = (y * ancho + x) * 4;
      datos.data[j] = datos.data[j + 1] = datos.data[j + 2] = v;
      datos.data[j + 3] = 255;
    }
  }
  ctx.putImageData(datos, 0, 0);
  ctx.lineWidth = 2;
  cuadros.forEach((fila, r) => fila.forEach((hora, n) => hora.forEach((e, k) => {
    if (e === 'vacio') return;
    const q = g.cuadro(r, n, k);
    ctx.strokeStyle = e === 'marcado' ? '#1d4ed8' : '#f59e0b';
    ctx.fillStyle = e === 'marcado' ? 'rgba(29, 78, 216, 0.25)' : 'rgba(245, 158, 11, 0.35)';
    const rect: [number, number, number, number] = [(q.x - tabla.x + margen) * RESOLUCION, (q.y - tabla.y + margen) * RESOLUCION, q.ancho * RESOLUCION, q.alto * RESOLUCION];
    ctx.fillRect(...rect);
    ctx.strokeRect(...rect);
  })));
  return c.toDataURL('image/jpeg', 0.8);
}
