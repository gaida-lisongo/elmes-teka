import Link from "next/link";
import { PageHeader, Panel, pillButton, rise } from "@/components/console/ui";
import { BoltIcon, CheckCircleIcon, DollarLineIcon, GroupIcon, PieChartIcon, TaskIcon } from "@/icons";

const PERKS = [
  { icon: <TaskIcon aria-hidden="true" />, title: "Dossier au format des microfinances", text: "Chiffre d'affaires retenu, marge, charges, ménage, bilan et ratios, calculés à partir de vos ventes réelles." },
  { icon: <DollarLineIcon aria-hidden="true" />, title: "Le montant que vous pouvez demander", text: "Une estimation prudente fondée sur votre capacité de remboursement et vos garanties." },
  { icon: <PieChartIcon aria-hidden="true" />, title: "Les garanties à proposer", text: "Ce que vos biens, votre stock et vos liquidités valent aux yeux d'une institution." },
  { icon: <BoltIcon aria-hidden="true" />, title: "Simulateur de crédit", text: "Échéance, coût total et taux effectif, comparés à votre capacité." },
  { icon: <GroupIcon aria-hidden="true" />, title: "Demande de soutien à un partenaire", text: "Présentez votre dossier à une institution financière partenaire." },
];

/** Écran d'invitation du plan Starter : aucun chiffre calculé, aucun accès aux données du dossier. */
export default function FinancementInvite() {
  return (
    <div className="space-y-5">
      <PageHeader
        crumbs={[{ label: "Tableau de bord", href: "/dashboard" }, { label: "Bilan" }, { label: "Financement" }]}
        title="Dossier de financement"
        subtitle="Préparez une demande de crédit solide, avec la méthode des microfinances."
      />
      <section style={rise(1)} className="platform-rise relative overflow-hidden rounded-[26px] bg-gradient-to-br from-brand-500 via-[#1A5BB8] to-brand-800 p-6 text-white shadow-[0_24px_50px_-24px_rgba(18,74,153,0.7)] sm:p-8">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div className="relative max-w-2xl">
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs">Packs Business et Premium</span>
          <p className="mt-5 text-2xl font-light sm:text-3xl">Savoir combien vous pouvez demander, avant d&apos;aller voir une institution</p>
          <p className="mt-3 text-sm text-white/80">Le dossier de financement fait partie des packs Business et Premium. Votre formule actuelle ne l&apos;inclut pas.</p>
          <Link href="/annees" className={`${pillButton.ghost} mt-6 !text-brand-700`}>Changer de formule</Link>
        </div>
      </section>
      <Panel index={2} title="Ce que le pack Business apporte">
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {PERKS.map((p) => (
            <li key={p.title} className="flex flex-col gap-2 rounded-[20px] bg-gray-50 p-4 dark:bg-white/[0.03]">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-400/15 dark:text-brand-300 [&_svg]:h-5 [&_svg]:w-5">{p.icon}</span>
              <p className="text-[15px] text-gray-900 dark:text-white">{p.title}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{p.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400"><CheckCircleIcon aria-hidden="true" className="h-4 w-4" />Estimation indicative : la décision de crédit appartient à l&apos;institution financière.</p>
      </Panel>
    </div>
  );
}
