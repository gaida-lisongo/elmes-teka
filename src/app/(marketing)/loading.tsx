/** Attente entre deux pages : la rue s'allume, sans l'ancien écran bleu. */
export default function Loading() {
  return (
    <div className="st-attente" role="status">
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <p>Chargement…</p>
    </div>
  );
}
