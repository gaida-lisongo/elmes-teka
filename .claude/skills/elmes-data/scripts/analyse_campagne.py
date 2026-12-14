#!/usr/bin/env python3
"""
Analyse d'une campagne TEKA-Talk : demandes en base (API agent) croisées avec les chiffres Meta.

Usage :
  analyse_campagne.py --event-id ID --meta meta.json [--journal journal.csv] [--rapport rapport.md]

meta.json : liste de lignes par publicité, telles que lues avec meta_insights (level=ad, date_preset=maximum) :
  [{"ad_name": "S1-01 · C · Perte · Statique", "adset_name": "S1-01 · C · Perte", "spend": 0.9,
    "impressions": 723, "link_clicks": 55, "lpv": 28, "meta_leads": 0}, ...]
Règles (sessions, score, angles) : marketing/campagnes/s1-01/analyses/regles.md
"""
import argparse, csv, datetime as dt, json, os, subprocess, sys
from collections import Counter, defaultdict

SESSIONS = {
    "Session 1": ["Barumbu", "Ngaliema", "Kintambo", "Lingwala", "Gombe", "Kinshasa"],
    "Session 2": ["Bandalungwa", "Kasa-Vubu", "Kalamu", "Selembao", "Ngiri-Ngiri", "Bumbu"],
    "Session 3": ["Mont-Ngafula", "Kisenso", "Limete", "Lemba", "Matete", "Makala"],
    "Session 4": ["Maluku", "Nsele", "Ndjili", "Kimbanseke", "Masina", "Ngaba"],
}
VENUES = {"Barumbu", "Kintambo", "Bandalungwa", "Ngiri-Ngiri", "Mont-Ngafula", "Lemba", "Nsele", "Masina"}
SESSION_OF = {c: s for s, cs in SESSIONS.items() for c in cs}
TEST_PHONES = {f"24389900000{i}" for i in range(1, 7)}
ANGLES = {"paix": "A · Paix", "liberte": "B · Liberté", "perte": "C · Perte"}
ADVANCED = {"INVITED", "CONFIRMED", "ATTENDED", "CUSTOMER"}


def fetch(event_id):
    q = os.path.join(os.path.dirname(__file__), "q.sh")
    out = subprocess.run([q, f"evenements?id={event_id}"], capture_output=True, text=True, check=True).stdout
    return json.loads(out)["data"]


def split_content(value):
    """utm_content = « angle-format » (ex. perte-statique) ; ancien lien : « perte » seul."""
    if not value:
        return None, None
    angle, _, fmt_ = value.lower().partition("-")
    return angle, (fmt_ or None)


def angle_of_ad(name):
    n = name.lower()
    for key in ANGLES:
        if key in n.replace("é", "e"):
            return key
    return "autre"


def fmt(x, unit=" $"):
    return "n/d" if x is None else f"{x:.2f}{unit}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--event-id", required=True)
    ap.add_argument("--meta", help="chiffres Meta par publicité (JSON)")
    ap.add_argument("--journal", help="CSV auquel ajouter une ligne")
    ap.add_argument("--rapport", help="fichier Markdown du rapport")
    a = ap.parse_args()

    data = fetch(a.event_id)
    reqs = [r for r in data["requests"] if r["phone"] not in TEST_PHONES and "TEST" not in r["fullName"].upper()]
    enrolled = [r for r in reqs if r["status"] != "DECLINED"]
    meta = json.load(open(a.meta)) if a.meta else []
    now = dt.datetime.now(dt.timezone(dt.timedelta(hours=1)))
    L = []
    L.append(f"# Analyse {data['event']['edition'] or ''} — {now:%d/%m/%Y %H:%M} (Kinshasa)\n")
    L.append(f"Événement : « {data['event']['title']} ». Demandes réelles : {len(reqs)} (tests exclus : {len(data['requests']) - len(reqs)}), inscrits (hors refusés) : {len(enrolled)}.\n")

    # 1. Sessions classées par score = inscrits
    by_commune = Counter(r["commune"] for r in enrolled)
    rows = []
    for s, communes in SESSIONS.items():
        members = [r for r in enrolled if SESSION_OF.get(r["commune"]) == s]
        rows.append((s, len(members), sum(r["status"] in ADVANCED for r in members), sum(bool(r["place"]) for r in members), communes))
    rows.sort(key=lambda x: (-x[1], -x[2]))
    other = [r for r in enrolled if r["commune"] not in SESSION_OF]
    L.append("## 1. Sessions classées par score (inscrits)\n")
    L.append("| Rang | Session | Score (inscrits) | Part | Invités ou plus | Place choisie | Communes (* = lieu possible) |")
    L.append("|---|---|---|---|---|---|---|")
    total = max(len(enrolled), 1)
    for i, (s, n, adv, placed, communes) in enumerate(rows, 1):
        detail = ", ".join(f"{c}{'*' if c in VENUES else ''} {by_commune[c]}" for c in sorted(communes, key=lambda c: -by_commune[c]) if by_commune[c]) or "aucune demande"
        L.append(f"| {i} | {s} | {n} | {n / total:.0%} | {adv} | {placed} | {detail} |")
    if other:
        L.append(f"\nHors sessions : {len(other)} ({', '.join(sorted({r['commune'] for r in other}))}).")
    venue_rank = sorted(((c, by_commune[c]) for c in VENUES), key=lambda x: -x[1])
    L.append("\nLieux possibles classés par demandes de la commune : " + ", ".join(f"{c} {n}" for c, n in venue_rank) + "\n")

    # 2. Angles : demandes en base x dépense Meta
    for r in reqs:
        r["_angle"], r["_format"] = split_content(r.get("angle"))
    leads_by_angle = Counter((r["_angle"] or "sans angle") for r in reqs)
    spend = defaultdict(float); imp = defaultdict(int); clicks = defaultdict(int); lpv = defaultdict(int)
    for m in meta:
        k = angle_of_ad(m.get("adset_name") or m["ad_name"])
        spend[k] += float(m.get("spend", 0)); imp[k] += int(m.get("impressions", 0))
        clicks[k] += int(m.get("link_clicks", 0)); lpv[k] += int(m.get("lpv", 0))
    L.append("## 2. Angles (ensembles de publicités)\n")
    L.append("| Angle | Dépense | Impressions | Clics lien | CTR | Pages vues | Demandes (base) | CPL | Pages vues → demande |")
    L.append("|---|---|---|---|---|---|---|---|---|")
    for k, label in ANGLES.items():
        n = leads_by_angle.get(k, 0)
        cpl = spend[k] / n if n else None
        ctr = clicks[k] / imp[k] if imp[k] else None
        conv = n / lpv[k] if lpv[k] else None
        L.append(f"| {label} | {fmt(spend[k])} | {imp[k]} | {clicks[k]} | {'n/d' if ctr is None else f'{ctr:.1%}'} | {lpv[k]} | {n} | {fmt(cpl)} | {'n/d' if conv is None else f'{conv:.0%}'} |")
    tot_spend = sum(spend.values()); n_ads = sum(leads_by_angle.get(k, 0) for k in ANGLES)
    L.append(f"\nTotal : dépense {fmt(tot_spend)}, demandes issues des publicités {n_ads}, CPL global {fmt(tot_spend / n_ads if n_ads else None)}.")
    extra = {k: v for k, v in leads_by_angle.items() if k not in ANGLES}
    if extra:
        L.append(f"Demandes sans angle publicitaire (ancien lien, direct, WhatsApp) : {sum(extra.values())} ({', '.join(f'{k} {v}' for k, v in extra.items())}).")

    # 3. Angle x session
    L.append("\n## 3. Angle x session (demandes)\n")
    L.append("| Session | " + " | ".join(ANGLES.values()) + " | Sans angle |")
    L.append("|---|" + "---|" * (len(ANGLES) + 1))
    for s in SESSIONS:
        c = Counter((r["_angle"] or "sans") for r in enrolled if SESSION_OF.get(r["commune"]) == s)
        L.append(f"| {s} | " + " | ".join(str(c.get(k, 0)) for k in ANGLES) + f" | {c.get('sans', 0)} |")

    # 4. Publicités (format)
    if meta:
        L.append("\n## 4. Publicités\n")
        L.append("| Publicité | Dépense | Impressions | CTR lien | Pages vues | Coût / page vue | Leads attribués Meta |")
        L.append("|---|---|---|---|---|---|---|")
        for m in sorted(meta, key=lambda m: -float(m.get("spend", 0))):
            i, c, v, sp = int(m.get("impressions", 0)), int(m.get("link_clicks", 0)), int(m.get("lpv", 0)), float(m.get("spend", 0))
            L.append(f"| {m['ad_name']} | {fmt(sp)} | {i} | {'n/d' if not i else f'{c / i:.1%}'} | {v} | {fmt(sp / v if v else None)} | {m.get('meta_leads', 0)} |")
        # Demandes par publicité : utm_content porte l'angle et le format.
        by_ad = Counter((r["_angle"], r["_format"]) for r in reqs if r["_angle"])
        L.append("\n### Demandes par publicité (base, utm_content)\n")
        L.append("| Angle | Format | Demandes | Dépense de la publicité | CPL |")
        L.append("|---|---|---|---|---|")
        spend_ad = {}
        for m in meta:
            name = m["ad_name"].lower().replace("é", "e")
            for fmt_name in ("statique", "carrousel", "gif", "video"):
                if fmt_name in name:
                    spend_ad[(angle_of_ad(m["ad_name"]), fmt_name)] = float(m.get("spend", 0))
        for (an, fo), n in sorted(by_ad.items(), key=lambda x: -x[1]):
            sp = spend_ad.get((an, fo))
            L.append(f"| {ANGLES.get(an, an)} | {fo or 'n/d'} | {n} | {fmt(sp)} | {fmt(sp / n if sp is not None and n else None)} |")

    # 5. Profil
    L.append("\n## 5. Profil des inscrits\n")
    L.append("- Vendeurs : " + ", ".join(f"{k} {v}" for k, v in Counter(r["sellers"] for r in enrolled).most_common()))
    L.append("- Boutiques : " + ", ".join(f"{k} {v}" for k, v in Counter(r["stores"] for r in enrolled).most_common()))
    L.append("- Statuts : " + ", ".join(f"{k} {v}" for k, v in Counter(r["status"] for r in reqs).most_common()))
    L.append("- Places : " + ", ".join(f"{k} {v}" for k, v in Counter(r["place"] or "non choisie" for r in reqs).most_common()))
    hours = Counter(dt.datetime.fromisoformat(r["createdAt"].replace("Z", "+00:00")).astimezone(dt.timezone(dt.timedelta(hours=1))).hour for r in reqs)
    L.append("- Heures d'arrivée (Kinshasa) : " + ", ".join(f"{h}h {n}" for h, n in sorted(hours.items())))

    report = "\n".join(L) + "\n"
    if a.rapport:
        open(a.rapport, "w").write(report)
    if a.journal:
        new = not os.path.exists(a.journal)
        with open(a.journal, "a", newline="") as f:
            w = csv.writer(f)
            if new:
                w.writerow(["horodatage", "demandes", "inscrits", "depense_usd", "cpl_usd"] + [f"session{i}" for i in range(1, 5)] + [f"demandes_{k}" for k in ANGLES] + [f"depense_{k}" for k in ANGLES])
            sess = {s: n for s, n, *_ in rows}
            w.writerow([now.strftime("%Y-%m-%d %H:%M"), len(reqs), len(enrolled), round(tot_spend, 2), round(tot_spend / n_ads, 3) if n_ads else ""]
                       + [sess[f"Session {i}"] for i in range(1, 5)] + [leads_by_angle.get(k, 0) for k in ANGLES] + [round(spend[k], 2) for k in ANGLES])
    sys.stdout.write(report)


if __name__ == "__main__":
    main()
