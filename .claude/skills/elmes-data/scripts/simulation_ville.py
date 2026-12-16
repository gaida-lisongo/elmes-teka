import numpy as np
rng=np.random.default_rng(1)
N=200000
def run(days,budget=10,venue=100,cap=50):
    # CPL ville entière : base Perte ville 0,46 $ (12 demandes), +25 % pour doubler le budget
    cpl=rng.lognormal(np.log(0.46*1.25),0.28,N)
    leads=rng.poisson(budget*days/cpl)
    p=rng.dirichlet([12,7,12,7],N)  # S1,S2,S3,S4 observés 11,6,11,6
    pres=rng.beta(20,20,N)          # présence ~50 %
    sale=rng.beta(5,45,N)           # vente ~10 %
    per=rng.multinomial(1,[.25]*4,size=1)  # placeholder
    sess=(leads[:,None]*p)
    present=np.minimum(sess*pres[:,None],cap)
    clients=rng.binomial(np.round(present).astype(int),sale[:,None]).sum(1)
    cost=budget*days+4*venue
    q=lambda a:np.percentile(a,[10,50,90]).round(1)
    print(f"{days} j, venue {venue}$: leads {q(leads)}, S1 {q(sess[:,0])}, S1 présents {q(present[:,0])}, clients {q(clients)}, P(>=10)={np.mean(clients>=10):.0%}, P(>=20)={np.mean(clients>=20):.0%}, coût {cost}$, CAC méd {cost/max(np.median(clients),1):.0f}$, recette méd {50*np.median(clients):.0f}$")
for d in (7,10,14):
    run(d,venue=100); run(d,venue=40)
