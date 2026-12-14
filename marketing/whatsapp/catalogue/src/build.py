# Images du catalogue WhatsApp : une par place (Gold, Argent, Bronze), même photo de salle que la campagne S1-01.
BG="../../../sources/higgsfield/teka-talk-conference.png"
HEAD='<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="ad.css"><link rel="stylesheet" href="fmt.css"><style>.tier{position:absolute;right:64px;top:52px;font-size:30px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#102B50;border-radius:999px;padding:12px 30px;box-shadow:0 8px 28px rgba(0,0,0,.35)}.event .free{display:inline-block;margin-top:6px;font-size:30px;font-weight:800;color:#102B50;background:#4ADE80;border-radius:12px;padding:6px 18px}</style></head><body>'
T={
 "gold":dict(name="Gold",color="linear-gradient(135deg,#F7D774,#D4A017)",pos="100% center",z="none",o="center",sub="Premiers rangs, au plus près de la démonstration."),
 "argent":dict(name="Argent",color="linear-gradient(135deg,#F1F4F8,#AEB8C6)",pos="55% center",z="none",o="center",sub="Rangs du milieu, vue sur toute la scène."),
 "bronze":dict(name="Bronze",color="linear-gradient(135deg,#E8A46A,#A9622A)",pos="0% center",z="none",o="center",sub="Derniers rangs, entrée et sortie faciles."),
}
import sys
EV={
 "s1-01":dict(kick="TEKA-Talk · Atelier pratique",title="Quand le patron sort, la caisse maigrit",line="Sam. 19 déc. · 16:30 · Barumbu · sur invitation"),
 "b1-01":dict(kick="TEKA-Talk · Pack Business",title="Trois boutiques, zéro taxi",line="Sam. 26 déc. · 16:30 · Lingwala · sur invitation"),
 "p1-01":dict(kick="TEKA-Talk · Pack Premium",title="Le conseiller qui ne dort jamais",line="Jeu. 31 déc. · 16:30 · Bandalungwa · sur invitation"),
}
# Usage : python3 build.py b1-01 p1-01  (sans argument : S1-01)
for ev in (sys.argv[1:] or ["s1-01"]):
 e=EV[ev]
 for k,t in T.items():
   html=(HEAD+f'<div class="p f11"><img class="bg" src="{BG}" style="object-position:{t["pos"]};transform:{t["z"]};transform-origin:{t["o"]}"><div class="shade"></div>'
     f'<img class="logo" src="logo.svg"><div class="tier" style="background:{t["color"]}">Place {t["name"]}</div>'
     f'<div class="top"><p class="kick">{e["kick"]}</p><h1>{e["title"]}</h1><p class="sub">{t["sub"]}</p></div>'
     f'<div class="bottom"><div class="bar"></div><p class="event"><span class="free">GRATUIT</span><br>{e["line"]}</p></div></div></body></html>')
   open(f"place-{k}.html" if ev=="s1-01" else f"{ev}-place-{k}.html","w").write(html)
