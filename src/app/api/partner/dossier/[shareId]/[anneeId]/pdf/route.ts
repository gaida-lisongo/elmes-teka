import { NextResponse } from "next/server";
import type { TDocumentDefinitions } from "pdfmake/interfaces";

import { getPartnerSession } from "@/lib/auth/partner-session";
import { buildDossierPdfContent } from "@/lib/credit/pdf";
import { parseRate } from "@/lib/credit/dossier";
import { loadSharedDossier } from "@/lib/partners/shared-dossier";
import { canExportPdf } from "@/lib/partners/sharing";

export const dynamic = "force-dynamic";

/** PDF du dossier partagé : même règle d'accès que la page (session, consentement, exercice), journalisé « Export PDF ». Seulement si tout est partagé. */
export async function GET(request: Request, { params }: { params: Promise<{ shareId: string; anneeId: string }> }) {
  const session = await getPartnerSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { shareId, anneeId } = await params;
  const url = new URL(request.url);
  const result = await loadSharedDossier(session, shareId, anneeId, {
    currency: url.searchParams.get("currency") === "CDF" ? "CDF" : "USD",
    usdCdfRate: parseRate(url.searchParams.get("rate")),
    action: "EXPORT_PDF",
  });
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 403 });
  if (!canExportPdf(result.scopes)) return NextResponse.json({ error: "Le commerçant n'a pas partagé toutes les sections : export PDF indisponible." }, { status: 403 });

  const pdfmake = (await import("pdfmake")).default;
  pdfmake.addFonts({ Helvetica: { normal: "Helvetica", bold: "Helvetica-Bold", italics: "Helvetica-Oblique", bolditalics: "Helvetica-BoldOblique" } });
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy((path) => ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"].includes(path));
  const docDefinition: TDocumentDefinitions = {
    defaultStyle: { font: "Helvetica", fontSize: 10 },
    pageMargins: [40, 60, 40, 60],
    content: [
      { text: result.tenantName, style: "title" },
      { text: "Dossier de financement", style: "subtitle" },
      { text: `${result.annee.label} — consultation par ${session.institutionName}`, style: "meta" },
      ...buildDossierPdfContent(result.dossier),
    ],
    styles: {
      title: { fontSize: 18, bold: true, margin: [0, 0, 0, 4] },
      subtitle: { fontSize: 14, color: "#465FFF", margin: [0, 0, 0, 6] },
      meta: { fontSize: 9, color: "#6b7280", margin: [0, 0, 0, 8] },
      sectionTitle: { fontSize: 12, bold: true, margin: [0, 10, 0, 6], color: "#374151" },
      footer: { fontSize: 8, color: "#9ca3af", italics: true },
      note: { fontSize: 8, color: "#6b7280", italics: true, margin: [0, 2, 0, 4] },
    },
  };
  const buffer = await pdfmake.createPdf(docDefinition).getBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="dossier-financement-${anneeId}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
