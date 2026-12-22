# Motivations des entrepreneurs informels — Données de recherche

> Sources : Rapport MicroSave/Malabar 2025 (914 MPME enquêtées), Banque Mondiale RDC, INS RDC, UNDP Congo, études académiques.
> Dernière mise à jour : 22 décembre 2026 (correction du chiffre de 81 %)

---

## Chiffres de cadrage (contexte marché)

| Indicateur | Valeur | Source |
|------------|--------|--------|
| Part des unités économiques dans l'informel | **99 %** | INS RDC |
| Part de l'emploi à Kinshasa dans l'informel | **70 %** | Pollet et al. 2017 |
| MPME = % des entreprises formelles | **90 %** | MicroSave 2025 |
| MPME = % de l'emploi total | **95 %** | MicroSave 2025 |
| MPME ayant amorcé une digitalisation | **51 %** (46 % chez les micro-entreprises) | MicroSave 2025 |
| Solutions de chaîne logistique, parmi les MPME déjà numérisées | **6 %** | MicroSave 2025 |
| Logiciel de gestion des stocks, parmi les **462 MPME déjà numérisées** (pas les 914) | **19 %** | MicroSave 2025 |
| Ayant du mal à collecter/organiser leurs données | **57 %** | MicroSave 2025 |

**Signal principal (corrigé le 22/12/2026)** : même parmi les MPME qui ont déjà commencé à se numériser, seules 19 % ont un logiciel de stock. On ne peut **pas** en déduire que « 81 % du marché cible » n'a pas d'outil de stock : ce chiffre, utilisé auparavant, était mal fondé. Ne pas l'employer en pitch.

> Biais de l'échantillon MicroSave : collecte en partie en ligne via des incubateurs et la FEC ; 69 % des répondants sont formellement enregistrés (78 % à Kinshasa). Il ne représente pas le petit commerce informel. Détail et sources : `strategies/marche/dimensionnement-rdc.md` (dossier projet, hors dépôt).

---

## Les 6 motivations réelles — par ordre de puissance

### 🥇 Motivation #1 — Arrêter de se faire voler

**Ce qui se passe sans outil** :
- Ventes non enregistrées par le vendeur → caisse court-circuitée
- Stock "disparu" sans explication (Aqua Congo case study : *"pertes financières liées à des vols en caisse"* avant digitalisation)
- Impossibilité de détecter un problème à distance

**Ce que l'entrepreneur veut** :
> Savoir exactement ce qui se vend, par qui, quand, et si la caisse correspond.

**Levier ELMES-TEKA** : Journal de caisse non modifiable par le vendeur + alertes temps réel + décrement stock automatique.

**Pourquoi c'est le levier #1** : C'est une douleur immédiate, concrète, quotidienne. L'entrepreneur a déjà subi une perte. Il ne veut pas un outil de gestion — il veut récupérer ce qu'on lui prend.

---

### 🥈 Motivation #2 — Superviser ses boutiques sans être sur place

**Profil concerné** : Entrepreneurs avec 2+ boutiques, souvent situés dans des zones différentes.

**Le problème** : L'entrepreneur ne peut physiquement être que dans un seul endroit. Sans outil, il délègue entièrement à des vendeurs sans aucun mécanisme de vérification.

**Ce que l'entrepreneur veut** :
> Voir en temps réel ce qui se passe dans chaque boutique, depuis son téléphone.

**Levier ELMES-TEKA** : Dashboard multi-boutiques + Pusher temps réel + KPIs par boutique.

**Donnée** : 71 % des MPME digitalisées utilisent les données pour mieux comprendre leur activité et adapter leurs décisions.

---

### 🥉 Motivation #3 — Ne plus jamais tomber en rupture de stock

**Le problème** : Sans suivi, le vendeur vend jusqu'à la rupture sans alerter. L'entrepreneur perd des ventes et découvre le stock vide en arrivant sur place.

**Ce que l'entrepreneur veut** :
> Être alerté quand un produit arrive à un niveau critique — avant la rupture.

**Levier ELMES-TEKA** : Alertes seuil critique + décrement automatique à chaque vente + inventaire périodique.

**Donnée** : Parmi les MPME **déjà numérisées** de l'enquête, seules **19 %** disposent d'un logiciel de gestion des stocks. C'est le module le moins équipé, et donc le plus différenciateur.

---

### #4 — Construire un dossier pour accéder au financement

**Le problème** : Les institutions de microfinance et banques exigent des bilans, états financiers, preuves d'activité. Les marchands informels n'ont rien de tel — pas parce qu'ils ne sont pas solvables, mais parce qu'ils n'ont aucun outil pour le prouver.

**Citation terrain** :
> *"Plus de smartphones, c'est plus d'accès aux services financiers numériques, et donc plus d'opportunités de créer des données financières."* — Microfin Orbit RDC

**Ce que l'entrepreneur veut** :
> Pouvoir un jour aller à la banque avec quelque chose de concret.

**Levier ELMES-TEKA** : Historique de transactions + exports Excel/PDF + score de crédibilité commerciale (roadmap).

**Contexte** : L'accès au crédit est le défi #1 des PME congolaises selon le rapport Banque Mondiale. Un outil qui construit passivement ce dossier = valeur perçue très forte, même si elle se matérialise plus tard.

---

### #5 — Connaître ses vrais chiffres pour grandir

**Le problème** : 57 % des MPME ont du mal à collecter et organiser leurs données. 33 % ne savent pas les analyser. Résultat : les décisions sont prises à l'instinct, pas sur des faits.

**Ce que l'entrepreneur veut** :
> Savoir quel produit rapporte vraiment, quelle boutique performe, quel vendeur est efficace.

**Levier ELMES-TEKA** : CA par boutique, par produit, par vendeur. Comparaison de périodes. Top produits, top clients.

**Citation** :
> *"Commencer par remplacer un registre papier par Excel peut être révolutionnaire pour une MPME."* — Melissa Etoke, COPA TRANSFORME

**Traduction ELMES-TEKA** : On va plus loin qu'Excel — données structurées, temps réel, multi-boutiques.

---

### #6 — Fidéliser ses clients et augmenter le panier moyen

**Le problème** : Dans le commerce informel, le marchand ne "connaît" ses clients que de mémoire. Il ne sait pas qui sont ses meilleurs clients, quand ils ont acheté pour la dernière fois, ni comment les récupérer s'ils partent.

**Ce que l'entrepreneur veut** :
> Faire revenir ses bons clients et savoir quoi leur proposer.

**Levier ELMES-TEKA** : Fiche client avec historique + segmentation actifs/inactifs + promotions ciblées.

**Donnée** : 71 % des MPME digitalisées utilisent les données pour mieux comprendre leurs clients.

---

## Freins à l'acquisition — ce qui bloque

| Frein | % micro-entreprises | Réponse ELMES-TEKA |
|-------|--------------------|--------------------|
| **Coût trop élevé** | **54 %** | Plan Starter accessible + preuve de ROI rapide |
| Manque de compétences | 26 % | UX simple, pas de formation comptable requise |
| Internet instable | 14 % | Mode dégradé + Next.js SSR (moins de JS côté client) |
| Pas convaincu des bénéfices | 10 % | Cas d'usage concrets (anti-vol > productivité abstraite) |

**Point clé** : Seuls **10 %** ne voient pas les bénéfices. La majorité voit la valeur — c'est le prix qui bloque. Un plan Starter à prix très bas avec preuve rapide de ROI (récupéré une semaine de ventes non enregistrées = abonnement payé) lève le frein principal.

---

## Formulation des messages de vente par motivation

| Motivation | Message court | Slide PPTX |
|------------|--------------|------------|
| Anti-vol | *"Sachez ce qui se vend réellement — depuis votre téléphone"* | Sécurité |
| Supervision | *"Gérez 3 boutiques comme si vous étiez dans chacune"* | Multi-boutiques |
| Stock | *"Fini les ruptures surprise — alerte automatique"* | Stocks |
| Financement | *"6 mois d'ELMES-TEKA = votre dossier de crédit"* | Scoring |
| Pilotage | *"Prenez des décisions sur des chiffres, pas des impressions"* | Dashboard |
| Fidélisation | *"Vos clients qui reviennent, c'est votre meilleure pub"* | Clients |

---

## Implications pour la présentation PPTX

1. **Commencer par la douleur, pas la feature** : Le slide d'ouverture doit parler de perte (vol, rupture, opacité) — pas de "gestion commerciale numérique"
2. **Le scoring crédit est un argument de fond** : Pas le premier accroche, mais le plus différenciateur sur le long terme
3. **La supervision à distance est l'argument le plus viral** : Un entrepreneur qui a plusieurs boutiques en parlera à d'autres
4. **Le prix est LE frein** : La présentation doit montrer le ROI en semaines, pas en mois

---

## Sources complètes

- MicroSave Network / Innogence Consulting, *Transformation digitale en RDC — État des lieux des MPME*, 2025
- Banque Mondiale, *Autopsie des écosystèmes MPME en RDC*, 2020
- INS RDC, *Recensement général des entreprises*
- Nsana Mutapayi & Kazadi Mutombo, *Micro-entreprise et secteur informel en RD Congo*, KU Leuven HIVA
- Microfin Orbit, *Construire sa réputation financière en RDC*, 2024
- UNDP Congo, *Immersion auprès des acteurs du secteur informel*, 2022
