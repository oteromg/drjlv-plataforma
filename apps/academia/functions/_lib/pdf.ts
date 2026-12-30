import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/** Las fuentes estándar no tienen todas las letras: las que faltan se escriben sin tilde o se quitan. */
const seguro = (t: string) => [...t.normalize('NFC').replace(/ł/g, 'l').replace(/Ł/g, 'L')].map((c) => (/[\x20-\x7e\xa1-\xff]/.test(c) ? c : c.normalize('NFKD').replace(/[^\x20-\x7e]/g, ''))).join('').trim();

/** Escribe a quién pertenece el ejemplar en todas las páginas y en los datos del archivo. */
export async function firmar(original: ArrayBuffer, nombre: string, pedido: number, titulo: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(original);
  // Un PDF retocado después de exportarlo guarda la versión vieja y la nueva de un mismo objeto. pdf-lib escribiría las dos
  // y muchos visores no podrían abrirlo: se queda solo la última.
  const ultima = new Map<number, number>();
  for (const [r] of doc.context.enumerateIndirectObjects()) ultima.set(r.objectNumber, Math.max(ultima.get(r.objectNumber) ?? 0, r.generationNumber));
  for (const [r] of doc.context.enumerateIndirectObjects()) if (r.generationNumber < ultima.get(r.objectNumber)!) doc.context.delete(r);
  const letra = await doc.embedFont(StandardFonts.Helvetica);
  const quien = seguro(nombre);
  const texto = quien ? `Ejemplar de ${quien} · pedido ${pedido}` : `Pedido ${pedido}`;
  for (const p of doc.getPages()) {
    const { x, y, width, height } = p.getCropBox();
    // Proporcional a la página, para que se lea igual en un A4 que en una guía de móvil.
    let size = Math.max(5.5, Math.min(width, height) * 0.0185);
    size = Math.min(size, (size * width * 0.9) / letra.widthOfTextAtSize(texto, size));
    p.drawText(texto, { x: x + (width - letra.widthOfTextAtSize(texto, size)) / 2, y: y + height * 0.006, size, font: letra, color: rgb(0.3, 0.36, 0.34) });
  }
  doc.setTitle(titulo);
  doc.setSubject(texto);
  return doc.save();
}
