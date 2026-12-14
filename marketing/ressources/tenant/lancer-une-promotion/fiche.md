# Lancer une promotion à -20 %

Fiche pilote S9 : ressource gestionnaire. Texte vérifié sur l'écran réel (passe 2) et dans le code (`promotions.actions.ts`, `workspace.actions.ts`).

Pack : Starter et au-dessus. Rôle : gestionnaire. Chemin : Menu › Clients.
Page du guide : https://elmes-teka.vercel.app/guide/clients-et-promotions

## Avant de commencer
- Vos clients doivent avoir déjà acheté (les ventes enregistrées par vos vendeurs les rattachent à leur fiche client).
- Pour envoyer des SMS : des crédits SMS. 30 crédits coûtent 2 USD, payables en Mobile Money depuis la page de la promotion. Chaque SMS accepté consomme un crédit ; un SMS refusé est recrédité.

## Les 6 étapes (le schéma)
1. **Menu Clients.** Le tableau montre vos clients, ceux qui achètent, ceux qui sont inactifs, et vos promotions.
2. **« Nouvelle promotion ».**
3. **Remplissez le formulaire** : Désignation, Code (ex. RETOUR20), Description, Réduction (%) = 20, Produits achetés minimum. Cliquez sur « Enregistrer ».
4. **« Voir les clients »** sur la carte de la promotion.
5. **Cochez les clients éligibles**, relisez le message SMS, puis « Envoyer à N client(s) ». Pas assez de crédits : « Recharger ».
6. **À la caisse**, le vendeur identifie le client : la réduction s'applique toute seule.

## Ce qu'il faut savoir (vérifié dans le code)
- **Le seuil compte les achats cumulés du client** : « Produits achetés minimum = 2 » signifie que le client a déjà acheté au moins 2 produits au total, pas qu'il doit en mettre 2 dans son panier. L'écran le dit : « Le seuil correspond au nombre cumulé de produits achetés par le client. »
- **La réduction s'applique à toute la vente** du client, pas à un seul article.
- **Le client n'est rattaché à la promotion qu'une fois le SMS livré.** Sans SMS livré, pas de réduction automatique à la caisse. Le vendeur ne peut pas rattacher une promotion lui-même.
- **Le message** peut contenir `{{name}}`, `{{promotion}}`, `{{code}}` et `{{reduction}}`. Tout autre mot entre accolades est refusé. 50 clients au maximum par envoi.
- **Si plusieurs promotions sont rattachées** au même client, la plus forte s'applique par défaut.
- **Le bouton « Envoyer » reste actif sans crédits** : l'envoi échoue alors avec « Crédits insuffisants : N requis ». Rechargez d'abord.
- **Erreurs fréquentes** : « Tous les champs obligatoires doivent être renseignés » (la description est obligatoire) ; « Ce code de promotion existe déjà » ; « Réduction invalide » (entre 0 et 100).
- **Modifier, archiver** : « Modifier » change la désignation, la description, la réduction, le seuil et le statut (actif ou inactif) ; le code ne change pas. « Archiver » retire la promotion de tous les clients.

## Trois cas d'utilisation (histoires fictives, Kinshasa)

**Cas 1 : réveiller les clients qui ne reviennent plus.**
*Histoire fictive.* Mama Joséphine tient une boutique de produits de beauté à Matete. En ouvrant la liste des clients d'une promotion, elle voit des mentions « Inactif depuis 46 j » à côté de plusieurs noms. Elle crée « RETOUR20 », 20 %, seuil de 2 produits, et envoie à ces clientes un message par SMS qui commence par leur prénom. Quand l'une d'elles revient, sa vendeuse l'identifie à la caisse et la réduction est déjà calculée.

**Cas 2 : tester avant de généraliser.**
*Histoire fictive.* Papa Didier vend du lait en poudre et des céréales à Ngaba. Il craint de réduire sa marge. Il envoie « -20 % » à cinq clients seulement, puis regarde sur la page de la promotion les compteurs « Associés », « SMS confirmés » et « Échecs ». Il sait ainsi combien de clients sont réellement touchés avant d'en choisir d'autres. Il sait aussi que la réduction s'applique à toute la vente de ces clients : il garde donc la liste courte.

**Cas 3 : récompenser les meilleurs clients avant les fêtes.**
*Histoire fictive.* Grâce Mukendi vend des pagnes à Limete. Avant les fêtes, elle crée « FETE20 » avec un seuil élevé : seules les clientes qui ont déjà beaucoup acheté figurent dans la liste. Elle les sélectionne et leur envoie un SMS de remerciement avec le code. Les autres clientes ne reçoivent rien : elle ne brade pas sa marge.

## Publications de ce pilote
| Format | Fichier | Statut |
|---|---|---|
| Image 1080 x 1350 | `promotion.png` (source : `_source/image.html`) | produite, à valider |
| GIF | `promotion.gif` (8 extraits de 1,8 s, écrans réels) | produit, à valider |
| Vidéo | `promotion.mp4` (73 s, voix Celine, étapes à l’écran) | produite, à valider |
| Légende | `legende.txt` | prête |
| Voix off | `voix-off.txt` | prête |
