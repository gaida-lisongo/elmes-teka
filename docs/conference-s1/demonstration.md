# Démonstration — TEKA-Talk S1-01

> Objectif : rejouer la caisse fantôme avec ELMES-TEKA, en 15 minutes, devant la salle.
> Tout ce qui est montré ici existe dans la codebase (vérifié le 13/12/2026). Ne rien ajouter au scénario sans vérifier dans le code.

## Les appareils

| Appareil | Compte | Rôle | Écran |
|---|---|---|---|
| Ordinateur + vidéoprojecteur | Patron (compte entrepreneur de démo) | Le patron « à Matadi » | `/dashboard`, puis menu des notifications (cloche) |
| Téléphone A | Vendeur de démo | Le vendeur dans la boutique | `/commandes/{boutique}` et `/depenses/{boutique}` |
| Téléphone B (secours) | Patron | Montrer que le patron suit depuis un téléphone | `/dashboard` |
| Routeur 4G ou partage de connexion | — | Internet de secours | — |

Ouvrir les sessions à 14:30 et ne plus se déconnecter (une session dure 7 jours).

## Données du compte de démonstration (à créer le J-3)

Créer le compte comme un vrai client (c'est aussi une répétition du parcours) :

1. Inscription entrepreneur : « Alimentation Papa José », commune Barumbu.
2. Exercice : pack Starter (paiement réel, prix plein ; ne pas utiliser `S1-01`).
3. Boutique : « Alimentation Papa José — Barumbu ».
4. Vendeur : « Junior » (nom fictif), affecté à la boutique. Noter son matricule et son mot de passe sur une fiche papier remise au « vendeur ».
5. Produits : les 10 articles de la table de l'atelier, avec des prix ronds en CDF (une seule devise pour toute la démo, une vente ne peut pas mélanger USD et CDF). Exemple :

   | Produit | Prix | Stock initial |
   |---|---|---|
   | Lait en poudre 400 g | 12 000 FC | 10 |
   | Sucre 1 kg | 4 000 FC | 20 |
   | Riz 5 kg | 25 000 FC | 8 |
   | Huile 1 L | 7 000 FC | 12 |
   | Savon | 1 500 FC | 30 |
   | Sardines | 3 000 FC | 24 |
   | Spaghetti 500 g | 2 500 FC | 20 |
   | Tomate concentrée | 1 000 FC | 30 |
   | Biscuits | 500 FC | 50 |
   | Eau 1,5 L | 1 500 FC | 24 |

6. Stock : affecter ces quantités à la boutique pour l'exercice actif.
7. Clients : « Maman Ndaya » et « Client comptoir » (noms fictifs, pas de vrai numéro).

Aucune vraie donnée de client ne doit apparaître à l'écran.

## Scénario (15 minutes)

| # | Temps | Téléphone vendeur | Écran patron (projeté) | Ce que dit l'animateur |
|---|---|---|---|---|
| 1 | 0:00 | — | Tableau de bord : ventes du jour | « Voici ce que voit Papa José, à Matadi. » |
| 2 | 1:00 | Nouvelle vente : client Maman Ndaya, 2 laits + 1 sucre → Valider | Le tableau de bord se met à jour en quelques secondes | « Je n'ai rien touché. La vente arrive toute seule. » |
| 3 | 3:00 | Nouvelle vente : 15 laits | Message « Stock insuffisant pour un des produits » sur le téléphone (montrer le téléphone à la caméra ou le lever) | « Il n'en reste que 8. Le système refuse. » |
| 4 | 5:00 | Montrer l'écran de vente : le prix n'est pas modifiable | — | « Le prix, c'est le patron qui le fixe. » |
| 5 | 6:00 | Dépenses : « Transport marchandise », 20 000 FC → Envoyer | La cloche affiche la demande | « Le vendeur déclare 20 000 FC de transport. » |
| 6 | 7:30 | — | Cloche → Refuser | « Le patron refuse. L'argent reste dans la caisse. » |
| 7 | 9:00 | Historique des ventes → annuler la vente de l'étape 2, motif « le client a changé d'avis » | La cloche affiche la demande d'annulation avec le motif | « Annuler une vente, c'est aussi une décision du patron. » |
| 8 | 11:00 | — | Cloche → Accepter : la vente est annulée, le stock revient | « Et tout reste écrit : qui, quand, pourquoi. » |
| 9 | 12:00 | Historique des ventes du vendeur (référence, heure, statut) | Tableau de bord, bloc « Supervision des boutiques » : CA du jour, nombre de ventes, vendeurs actifs | « Le vendeur honnête a enfin une preuve de son travail. » |
| 10 | 13:00 | — | Passer à D12 | Offre (voir `speech.md`) |

## Plan B

| Problème | Signe | Action |
|---|---|---|
| Internet lent ou coupé | La page tourne plus de 10 s | Basculer le téléphone et l'ordinateur sur le routeur 4G ; si toujours rien, lancer la vidéo de secours |
| Le tableau de bord ne se met pas à jour | La vente est validée mais l'écran ne bouge pas après 10 s | Recharger la page du tableau de bord (F5) : la vente est là. Dire « on rafraîchit, comme le patron le ferait » |
| Session expirée | Page de connexion | Se reconnecter (identifiants sur la fiche papier, jamais à l'écran) |
| Erreur inattendue | Message rouge | Ne pas lire l'erreur à voix haute, passer à l'étape suivante, ou lancer la vidéo de secours |
| Vidéoprojecteur en panne | — | Faire la démo sur le téléphone B, tourné vers la salle, en commentant |

**Vidéo de secours** : enregistrer l'écran pendant la répétition du J-2 (ordinateur et téléphone côte à côte, filmés avec un troisième téléphone). La garder en local sur l'ordinateur et sur la clé USB.

## Remise à zéro (J-1 au soir et après la répétition)

Le scénario annule ses propres ventes, mais la répétition laisse des traces :

- Vérifier qu'aucune dépense ni demande d'annulation n'est en attente (cloche vide).
- Remettre le stock initial du tableau ci-dessus (approvisionnement depuis le compte patron).
- Les ventes de répétition restent dans l'historique : c'est acceptable (elles sont datées d'un autre jour et le tableau de bord affiche les ventes du jour).
