"use client";

import { useState, type ReactNode } from "react";
import gsap from "gsap";
import Money from "@/components/common/Money";
import { cx, pillButton } from "@/components/console/ui";
import { CheckLineIcon, CloseLineIcon, DollarLineIcon } from "@/icons";
import { CarteBleue, CaseBleue, Cloche, EnTeteApp, Initiales, MontantsParDevise, Pastille, TeteFeuille, pluriel } from "./commun";
import { BOUTIQUE, DEPENSE, JOUR_AVANT, VENDEUR, VENTE, moins, plus, selon, type ChoixDevise, type Devise, type Jour, type Montants } from "./calculs";
import { changerScene, repere, useEcran, type PropsEcran } from "./useEcran";

interface Props extends PropsEcran {
  boutique?: string;
  vendeur?: string;
  /** La journée avant la vente et avant la dépense. */
  jour?: Jour;
  vente?: { montant: number; devise: Devise };
  depense?: { reference: string; montant: number; devise: Devise };
  /** Monnaie de travail choisie par le patron. */
  monnaie?: ChoixDevise;
  onApprouver?: () => void;
  onRefuser?: () => void;
}

/**
 * Le téléphone du patron : la vente arrive, puis une dépense attend sa décision.
 * Si un rappel de geste est fourni, l'écran attend la réponse du visiteur, même quand le défilement avance.
 */
export default function EcranPatron({
  className,
  boutique = BOUTIQUE,
  vendeur = VENDEUR,
  jour = JOUR_AVANT,
  vente = VENTE,
  depense = DEPENSE,
  monnaie = "CDF",
  onApprouver,
  onRefuser,
  ...pilotage
}: Props) {
  const [approuvee, setApprouvee] = useState(true);
  const interactif = Boolean(onApprouver || onRefuser);

  const { scope, allerA } = useEcran({
    ...pilotage,
    etapeGeste: interactif ? "attente" : undefined,
    attendre: interactif,
    construire: (t) => {
      gsap.set([".s-jour", ".avant"], { autoAlpha: 1 });
      gsap.set([".s-demande", ".s-resultat", ".apres"], { autoAlpha: 0 });
      t.addLabel(repere(0), 0)
        .to(".avant", { autoAlpha: 0, y: 12, duration: 0.25, ease: "power1.in" }, 0.9)
        .fromTo(".apres", { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 1.15)
        .fromTo(".s-jour .cloche-nombre", { scale: 0 }, { scale: 1, duration: 0.3 }, 2.2)
        .addLabel("ouvrir", 2.9)
        .addLabel(repere(1), 2.9);
      changerScene(t, ".s-jour", ".s-demande", "ouvrir");
      t.addLabel("attente", 3.7)
        .addLabel(repere(2), 4.4)
        .to(".s-demande .choisie", { scale: 0.95, duration: 0.15, yoyo: true, repeat: 1 }, 4.6)
        .addLabel("decide", 4.9);
      changerScene(t, ".s-demande", ".s-resultat", "decide");
      t.fromTo(".s-resultat .effet", { opacity: 0, y: 8 }, { opacity: 1, y: 0, stagger: 0.12 }, 5.4).to({}, { duration: 0.4 });
    },
  });

  const decider = (oui: boolean) => {
    setApprouvee(oui);
    allerA(undefined, "decide");
    if (oui) onApprouver?.();
    else onRefuser?.();
  };

  const ventes = plus(jour.ventes, vente.devise, vente.montant);
  const depenses = approuvee ? plus(jour.depenses, depense.devise, depense.montant) : jour.depenses;

  return (
    <div ref={scope} className={cx("ec-ecran", className)} role="group" aria-label="Exemple : le patron suit sa boutique depuis son téléphone">
      <div className="ec-scenes">
        {/* 1. La vente arrive */}
        <div className="ec-scene ec-cachee s-jour">
          <EnTeteApp espace="Espace entrepreneur" action={<Cloche nombre={1} />} />
          <Titre />
          <CarteBleue className="mx-3 mt-3">
            <p className="text-sm text-white/85">Aujourd&apos;hui</p>
            <p className="mt-1 text-[17px]">Ventes du jour</p>
            <div className="mt-4 grid">
              <Ventes className="avant" montants={selon(jour.ventes, monnaie)} nombre={jour.nombreVentes} />
              <Ventes className="apres ec-cachee" montants={selon(ventes, monnaie)} nombre={jour.nombreVentes + 1} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <CaseBleue titre="Dépenses du jour" detail={pluriel(jour.nombreDepenses, "dépense", "dépenses")}>
                <MontantsParDevise montants={selon(jour.depenses, monnaie)} />
              </CaseBleue>
              <CaseBleue titre="Résultat du jour" detail="Recettes moins charges">
                <div className="grid">
                  <div className="avant [grid-area:1/1]">
                    <MontantsParDevise montants={selon(moins(jour.ventes, jour.depenses), monnaie)} />
                  </div>
                  <div className="apres ec-cachee [grid-area:1/1]">
                    <MontantsParDevise montants={selon(moins(ventes, jour.depenses), monnaie)} />
                  </div>
                </div>
              </CaseBleue>
            </div>
          </CarteBleue>
          <Boutiques>
            <Boutique className="avant" nom={boutique} montants={selon(jour.ventes, monnaie)} nombre={jour.nombreVentes} />
            <Boutique className="apres ec-cachee" nom={boutique} montants={selon(ventes, monnaie)} nombre={jour.nombreVentes + 1} />
          </Boutiques>
        </div>

        {/* 2. La dépense attend sa réponse. C'est aussi l'état affiché sans JavaScript. */}
        <div className="ec-scene s-demande">
          <EnTeteApp espace="Espace entrepreneur" action={<Cloche nombre={1} />} />
          <div className="ec-feuille">
            <TeteFeuille titre="Notifications" detail="1 demande à traiter" />
            <div className="px-3 py-3">
              <p className="px-2 pb-2 text-xs font-medium uppercase tracking-wide text-gray-500">Aujourd&apos;hui</p>
              <div className="rounded-2xl bg-brand-25 p-3">
                <div className="flex gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-warning-50 text-warning-600">
                    <DollarLineIcon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-brand-800">Dépense · {depense.reference}</p>
                    <p className="mt-0.5 text-sm text-gray-600">
                      {boutique} · {vendeur} · 1 ligne · <Money amount={depense.montant} currency={depense.devise} className="font-medium text-gray-800" />
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => decider(true)} className={cx(pillButton.primary, "px-4 shadow-none", approuvee && "choisie")}>
                    <CheckLineIcon aria-hidden="true" className="h-4 w-4" />
                    Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => decider(false)}
                    className={cx("inline-flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm text-error-600 ring-1 ring-error-200 transition hover:bg-error-50", !approuvee && "choisie")}
                  >
                    <CloseLineIcon aria-hidden="true" className="h-4 w-4" />
                    Rejeter
                  </button>
                  <Pastille ton="attente">En attente</Pastille>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. L'effet de la décision */}
        <div className="ec-scene ec-cachee s-resultat" aria-live="polite">
          <EnTeteApp espace="Espace entrepreneur" />
          <Titre />
          <CarteBleue className="mx-3 mt-3">
            <p className="text-sm text-white/85">Aujourd&apos;hui</p>
            <p className="mt-1 text-[17px]">Ventes du jour</p>
            <Ventes className="mt-4" montants={selon(ventes, monnaie)} nombre={jour.nombreVentes + 1} />
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <div className="effet">
                <CaseBleue titre="Dépenses du jour" detail={pluriel(jour.nombreDepenses + (approuvee ? 1 : 0), "dépense", "dépenses")}>
                  <MontantsParDevise montants={selon(depenses, monnaie)} />
                </CaseBleue>
              </div>
              <div className="effet">
                <CaseBleue titre="Résultat du jour" detail="Recettes moins charges">
                  <MontantsParDevise montants={selon(moins(ventes, depenses), monnaie)} />
                </CaseBleue>
              </div>
            </div>
          </CarteBleue>
          <div className="effet mx-3 mt-3 flex items-center justify-between gap-3 rounded-[20px] bg-white p-4">
            <div className="min-w-0">
              <p className="truncate text-sm text-gray-900">{depense.reference}</p>
              <p className="text-sm text-gray-600">
                <Money amount={depense.montant} currency={depense.devise} />
              </p>
            </div>
            <Pastille ton={approuvee ? "succes" : "erreur"}>{approuvee ? "Approuvée" : "Rejetée"}</Pastille>
          </div>
        </div>
      </div>
    </div>
  );
}

EcranPatron.etapes = ["La vente arrive", "La dépense à valider", "La décision"];

function Titre() {
  return <p className="px-4 text-[26px] font-light tracking-tight text-gray-900">Tableau de bord</p>;
}

/** « Boutiques aujourd'hui » : la suite du vrai tableau de bord, sous la carte bleue. */
function Boutiques({ children }: { children: ReactNode }) {
  return (
    <div className="mx-3 mt-3 rounded-[26px] bg-white p-3.5">
      <p className="px-1 text-[15px] text-gray-900">Boutiques aujourd&apos;hui</p>
      <div className="mt-2.5 grid">{children}</div>
    </div>
  );
}

function Boutique({ nom, montants, nombre, className }: { nom: string; montants: Montants; nombre: number; className?: string }) {
  return (
    <div className={cx("min-w-0 rounded-[20px] bg-gray-50 p-3 [grid-area:1/1]", className)}>
      <div className="flex items-center gap-3">
        <Initiales nom={nom} />
        <div className="min-w-0">
          <p className="truncate text-sm text-gray-900">{nom}</p>
          <p className="text-xs text-gray-600">{pluriel(nombre, "vente aujourd'hui", "ventes aujourd'hui")}</p>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="num text-[20px] font-light leading-none text-gray-900">
          <MontantsParDevise montants={montants} />
        </div>
        <Pastille ton="succes">1 vendeur actif</Pastille>
      </div>
    </div>
  );
}

function Ventes({ montants, nombre, className }: { montants: Montants; nombre: number; className?: string }) {
  return (
    <div className={cx("[grid-area:1/1]", className)}>
      <div className="num text-[38px] font-light leading-none">
        <MontantsParDevise montants={montants} secondaire="text-xl" />
      </div>
      <p className="mt-3 text-sm text-white/85">{pluriel(nombre, "vente enregistrée", "ventes enregistrées")}</p>
    </div>
  );
}
