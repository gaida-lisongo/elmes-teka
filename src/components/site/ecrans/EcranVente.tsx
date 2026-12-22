"use client";

import { useState } from "react";
import gsap from "gsap";
import Money from "@/components/common/Money";
import { cx, pillButton } from "@/components/console/ui";
import { CheckCircleIcon, DownloadIcon, PlusIcon } from "@/icons";
import { EnTeteApp, Etapes, Initiales, Pastille, TeteFeuille } from "./commun";
import { ARTICLES, BOUTIQUE, CLIENTE, VENDEUR, VENTE, type Article, type Devise } from "./calculs";
import { changerScene, repere, useEcran, type PropsEcran } from "./useEcran";

interface Props extends PropsEcran {
  boutique?: string;
  client?: { nom: string; detail: string };
  vendeur?: string;
  reference?: string;
  articles?: Article[];
  devise?: Devise;
  /** Le visiteur a validé la vente de cet article. */
  onValider?: (article: Article) => void;
}

const ETAPES = ["Client", "Articles", "Validation"];

/** Le vendeur choisit un article, valide, et la vente est enregistrée avec sa facture. */
export default function EcranVente({
  className,
  boutique = BOUTIQUE,
  client = CLIENTE,
  vendeur = VENDEUR,
  reference = VENTE.reference,
  articles = ARTICLES,
  devise = "CDF",
  onValider,
  ...pilotage
}: Props) {
  const [choisi, setChoisi] = useState(0);
  const article = articles[choisi] ?? articles[0];

  const { scope, allerA } = useEcran({
    ...pilotage,
    etapeGeste: onValider ? "resume" : undefined,
    construire: (t) => {
      // Hors chronologie : un « set » au temps 0 ne se dessine pas tant qu'elle est en pause.
      gsap.set(".s-articles", { autoAlpha: 1 });
      gsap.set([".s-resume", ".s-facture"], { autoAlpha: 0 });
      t.addLabel(repere(0), 0).fromTo(".choix", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.7)
        .to(".ligne-choisie", { scale: 0.97, duration: 0.15, yoyo: true, repeat: 1 }, 0.9)
        .addLabel("choisi", 1.3)
        .addLabel(repere(1), 1.3);
      changerScene(t, ".s-articles", ".s-resume", "choisi");
      t.addLabel("resume", 2)
        .to(".valider", { scale: 0.95, duration: 0.15, yoyo: true, repeat: 1 }, 3.1)
        .addLabel("valide", 3.4)
        .addLabel(repere(2), 3.4);
      changerScene(t, ".s-resume", ".s-facture", "valide");
      t.fromTo(".f-ligne", { opacity: 0, y: 10 }, { opacity: 1, y: 0, stagger: 0.12 }, 3.9).to({}, { duration: 0.5 });
    },
  });

  return (
    <div ref={scope} className={cx("ec-ecran", className)} role="group" aria-label="Exemple : le vendeur enregistre une vente">
      <EnTeteApp espace="Espace vendeur" />

      <div className="ec-scenes">
        {/* Étape 2 : articles */}
        <div className="ec-scene ec-cachee s-articles">
          <div className="ec-feuille">
            <TeteFeuille titre="Nouvelle vente" detail={boutique} />
            <div className="flex flex-col gap-3 px-4 py-3">
              <Etapes courante={2} noms={ETAPES} />
              <Client {...client} />
              <ul className="overflow-hidden rounded-xl border border-gray-200">
                {articles.map((a, i) => (
                  <li key={a.code}>
                    <button
                      type="button"
                      onClick={() => {
                        setChoisi(i);
                        allerA("resume", "choisi");
                      }}
                      className={cx("relative flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50", i === choisi && "ligne-choisie")}
                    >
                      {i === choisi && <span aria-hidden="true" className="choix absolute inset-0 bg-brand-50 opacity-0" />}
                      <span className="relative min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-gray-800">{a.nom}</span>
                        <span className="block text-[13px] text-gray-500">
                          {a.code} — Stock : {a.stock}
                        </span>
                      </span>
                      <span className="relative text-sm font-semibold text-gray-800">
                        <Money amount={a.prix} currency={devise} />
                      </span>
                      <PlusIcon aria-hidden="true" className="relative h-5 w-5 text-brand-500" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Étape 3 : validation */}
        <div className="ec-scene ec-cachee s-resume">
          <div className="ec-feuille">
            <TeteFeuille titre="Nouvelle vente" detail={boutique} />
            <div className="flex flex-col gap-3 px-4 py-3">
              <Etapes courante={3} noms={ETAPES} />
              <Client {...client} />
              <Ligne article={article} devise={devise} />
              <div className="flex items-center justify-between rounded-[20px] bg-brand-25 p-4">
                <span className="text-sm text-gray-600">Total</span>
                <span className="num text-[28px] font-light leading-none text-gray-900">
                  <Money amount={article.prix} currency={devise} />
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  allerA(undefined, "valide");
                  onValider?.(article);
                }}
                className={cx(pillButton.primary, "valider w-full justify-center")}
              >
                <span className={pillButton.primaryIcon}>
                  <CheckCircleIcon aria-hidden="true" />
                </span>
                Valider la vente
              </button>
            </div>
          </div>
        </div>

        {/* Vente enregistrée. C'est aussi l'état affiché sans JavaScript. */}
        <div className="ec-scene s-facture">
          <div className="ec-feuille">
            <TeteFeuille titre={`Vente ${reference}`} detail={`Aujourd'hui, ${VENTE.heure}`} />
            <div className="flex flex-col gap-3 px-4 py-3">
              <div>
                <Pastille ton="succes">Confirmée</Pastille>
              </div>
              <div className="f-ligne rounded-[20px] bg-brand-25 p-4">
                <p className="text-xs text-gray-500">Total de la vente</p>
                <p className="num mt-1 text-[34px] font-light leading-none text-gray-900">
                  <Money amount={article.prix} currency={devise} />
                </p>
              </div>
              <dl className="f-ligne grid grid-cols-2 gap-2 text-sm">
                {[
                  ["Client", client.nom],
                  ["Vendeur", vendeur],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 rounded-2xl bg-gray-50 px-3 py-2.5">
                    <dt className="text-xs text-gray-500">{k}</dt>
                    <dd className="truncate text-gray-900">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="f-ligne">
                <p className="mb-1.5 text-sm text-gray-700">Articles</p>
                <Ligne article={article} devise={devise} />
              </div>
              {/* Libellé seul : la facture d'exemple ne se télécharge pas ici. */}
              <p className={cx("f-ligne", pillButton.primary, "w-full justify-center hover:bg-brand-500")}>
                <span className={pillButton.primaryIcon}>
                  <DownloadIcon aria-hidden="true" />
                </span>
                Télécharger la facture
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

EcranVente.etapes = ["Choisir l'article", "Valider la vente", "Facture"];

function Client({ nom, detail }: { nom: string; detail: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-gray-50 p-2.5">
      <Initiales nom={nom} />
      <div className="min-w-0">
        <p className="truncate text-sm text-gray-900">{nom}</p>
        <p className="truncate text-xs text-gray-500">{detail}</p>
      </div>
    </div>
  );
}

function Ligne({ article, devise }: { article: Article; devise: Devise }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-gray-50 p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-gray-900">{article.nom}</p>
        <p className="text-xs text-gray-500">
          1 × <Money amount={article.prix} currency={devise} /> · {article.code}
        </p>
      </div>
      <p className="num shrink-0 text-sm text-gray-900">
        <Money amount={article.prix} currency={devise} />
      </p>
    </div>
  );
}
