/** Para buscar sin importar tildes ni mayúsculas. */
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
