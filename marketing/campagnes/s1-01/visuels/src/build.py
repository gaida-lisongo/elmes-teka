import json
S="../../../../sources/higgsfield/"
EVENT='<p class="event">TEKA-Talk · <span>Entrée gratuite</span><br>Sam. 19 déc. · 16:30 · Barumbu</p>'
HEAD='<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="ad.css"><link rel="stylesheet" href="fmt.css"></head><body>'
FINAL=dict(bg=S+"teka-talk-conference.png",pos="center 40%",kick="Atelier pratique · 50 places",h="Venez voir comment faire.",sub="Entrée gratuite, sur invitation.",event=True)
A={
 "paix":[
  dict(bg="paix-45.png",pos="center 55%",kick="TEKA-Talk · Atelier gratuit",h="Votre vendeur, c'est souvent la famille.",sub=""),
  dict(bg=S+"s1-papa-jose-caisse-b.png",pos="center 50%",kick="À la fermeture",h="Le soir, le compte ne tombe pas. Qui croire ?",sub="Accuser casse la famille. Se taire vide la caisse."),
  dict(bg=S+"couverture-dame.png",pos="70% 40%",kick="La solution",h="Une trace pour chaque vente.",sub="Elle protège aussi le vendeur honnête."),
  FINAL],
 "liberte":[
  dict(bg="liberte-45.png",pos="center 50%",kick="TEKA-Talk · Atelier gratuit",h="Sortez. Votre boutique vous suit.",sub=""),
  dict(bg=S+"b1-gpt.png",pos="30% 50%",kick="Chaque fois que vous sortez",h="Grand Marché, matanga, culte, voyage…",sub="Que se passe-t-il dans la boutique ?"),
  dict(bg=S+"p1-gpt.png",pos="60% 50%",kick="Depuis votre téléphone",h="Chaque vente, au moment où elle est faite.",sub="Et chaque dépense, avant de l'accepter."),
  FINAL],
 "perte":[
  dict(bg="perte-45.png",pos="center 60%",kick="TEKA-Talk · Atelier gratuit",h="5 000 FC par jour",sub="Une petite fuite ?"),
  dict(bg=S+"s1-papa-jose-caisse-a.png",pos="center 50%",kick="D'où ça vient",h="Une vente non notée. Un prix arrangé.",sub="Une dépense gonflée."),
  dict(bg="perte-916.png",pos="center 55%",kick="Sur une année",h="= 1 560 000 FC",sub="6 jours sur 7, 52 semaines."),
  FINAL],
}
jobs=[]
def card(d,cls,extra=""):
  sub=f'<p class="sub">{d["sub"]}</p>' if d.get("sub") else ""
  ev=f'<div class="bottom"><div class="bar"></div>{EVENT}</div>' if d.get("event") else ""
  return f'<div class="p {cls}"><img class="bg" src="{d["bg"]}" style="object-position:{d["pos"]}"><div class="shade"></div><img class="logo" src="logo.svg"><div class="top"><p class="kick">{d["kick"]}</p><h1>{d["h"]}</h1>{sub}</div>{ev}{extra}</div>'
for a,cards in A.items():
  for i,d in enumerate(cards):
    n=f"car-{a}-{i+1}"
    open(n+".html","w").write(HEAD+card(d,"f11",f'<div class="step">{i+1}/4</div>')+"</body></html>")
    jobs.append(dict(html=n+".html",out=f"../s1-01-{a}-carrousel-{i+1}.jpg",w=1080,h=1080))
    # GIF frames 4:5
    n=f"gif-{a}-{i+1}"
    open(n+".html","w").write(HEAD+card(d,"f45 gif")+"</body></html>")
    jobs.append(dict(html=n+".html",out=f"frames/gif-{a}-{i+1}.png",w=1080,h=1350))
    # Video: background-free overlay + separate background
    n=f"vid-{a}-{i+1}"
    ov=card(d,"f916 ov").replace(f'<img class="bg" src="{d["bg"]}" style="object-position:{d["pos"]}">','')
    open(n+".html","w").write(HEAD+ov+"</body></html>")
    jobs.append(dict(html=n+".html",out=f"frames/vid-{a}-{i+1}.png",w=1080,h=1920,transparent=True))
    json.dump
json.dump(jobs,open("jobs.json","w"),indent=0)
json.dump({a:[d["bg"] for d in c] for a,c in A.items()},open("bgs.json","w"))
