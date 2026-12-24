/*
 * Le choix de la place en ligne est retiré. D'anciens liens du catalogue WhatsApp circulent encore :
 * ils mènent à la fiche. Les paramètres (?tel=…, un numéro de téléphone) ne sont jamais recopiés,
 * et aucune page n'est affichée ici : le pixel Meta ne voit pas l'ancienne adresse.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string; place: string }> }) {
  const { slug } = await params;
  return new Response(null, {
    status: 307,
    headers: { Location: `/evenements/${encodeURIComponent(slug)}`, "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" },
  });
}
