import Link from "next/link";

import { Avatar, StatusPill, cx, list } from "@/components/console/ui";
import { expiryText, showDate } from "@/components/partner/share-ui";
import { ArrowRightIcon } from "@/icons";
import type { PartnerShareRow } from "@/lib/partners/portal-data";
import { SHARE_SCOPES, canExportPdf } from "@/lib/partners/sharing";

/*
 * Carte d'un partage ouvert, commune à l'accueil et à la liste des dossiers. Aucun montant ici :
 * le dossier n'est calculé (et la consultation journalisée) qu'à son ouverture.
 */
export default function SharedDossierCard({ share, lastViewedAt }: { share: PartnerShareRow; lastViewedAt?: string }) {
  const single = share.anneeIds.length === 1;
  return (
    <li className={cx(list.card, "gap-3")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={share.tenantName} seed={share.id} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[17px] text-gray-900 dark:text-white">{share.tenantName}</p>
            <p className={list.sub}>{expiryText(share.expiresAt)}</p>
          </div>
        </div>
        {!lastViewedAt && <StatusPill tone="brand">Nouveau</StatusPill>}
      </div>

      <p className={list.meta}>
        {lastViewedAt ? `Dernière consultation le ${showDate(lastViewedAt)}` : "Jamais ouvert"}
        {" · "}
        {canExportPdf(share.scopes) ? "PDF disponible" : `${share.scopes.length} sections sur ${SHARE_SCOPES.length}, sans PDF`}
      </p>

      <ul className="mt-auto space-y-2">
        {share.anneeIds.map((id, i) => (
          <li key={id}>
            <Link
              href={`/partenaire/dossiers/${share.id}/${id}`}
              aria-label={`Ouvrir le dossier de ${share.tenantName}, ${share.anneeLabels[i]}`}
              className={cx(
                "flex min-h-11 items-center justify-between gap-3 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-sm text-gray-800 shadow-[0_1px_2px_rgba(16,43,80,0.08)] transition hover:text-brand-600 dark:bg-white/[0.08] dark:text-white",
                single && list.stretched,
              )}
            >
              {share.anneeLabels[i]}
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500 text-white">
                <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}
