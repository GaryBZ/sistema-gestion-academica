/** Descarga un libro generado con exceljs. */
export function descargarExcel(datos: BlobPart, archivo: string) {
  const url = URL.createObjectURL(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${archivo}.xlsx`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
