/* Rendu serveur d'un PDF pdfmake avec la police Roboto fournie avec pdfmake (accès réseau et fichiers bloqués). */
import path from "node:path";
import type { TDocumentDefinitions } from "pdfmake/interfaces";

export async function renderPdf(definition: TDocumentDefinitions): Promise<Uint8Array> {
  const pdfmake = (await import("pdfmake")).default;
  const fontDir = path.join(process.cwd(), "node_modules", "pdfmake", "fonts", "Roboto");
  const fontFiles = {
    normal: path.join(fontDir, "Roboto-Regular.ttf"),
    bold: path.join(fontDir, "Roboto-Medium.ttf"),
    italics: path.join(fontDir, "Roboto-Italic.ttf"),
    bolditalics: path.join(fontDir, "Roboto-MediumItalic.ttf"),
  };
  pdfmake.addFonts({ Roboto: fontFiles });
  pdfmake.setUrlAccessPolicy(() => false);
  const allowed = Object.values(fontFiles).map((f) => path.normalize(f));
  pdfmake.setLocalAccessPolicy((p: string) => allowed.includes(path.normalize(p)));
  return pdfmake.createPdf(definition).getBuffer();
}
