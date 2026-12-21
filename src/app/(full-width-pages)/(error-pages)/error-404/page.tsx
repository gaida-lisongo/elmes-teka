import type { Metadata } from "next";
import NotFound from "@/app/not-found";

export const metadata: Metadata = { title: "Page introuvable | ELMES-TEKA" };

/** Ancienne page de démonstration TailAdmin : affiche désormais la 404 ELMES-TEKA. */
export default function Error404() {
  return <NotFound />;
}
