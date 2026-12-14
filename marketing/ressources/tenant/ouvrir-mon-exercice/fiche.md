# Ouvrir mon exercice et payer par Mobile Money

Ressource S2 : gestionnaire. Texte vérifié dans le code (`annees.actions.ts`, `AnneesClient.tsx`, `plans.ts`) et sur l'écran réel `/annees`. **Aucun paiement n'a été déclenché** : le tiroir « Nouvel exercice » est rempli avec des valeurs fictives puis refermé, sans cliquer sur « Créer et payer ».

Pack : tous. Rôle : gestionnaire. Chemin : menu du profil › Exercices (`/annees`).
Page du guide : https://elmes-teka.vercel.app/guide/exercice-et-abonnement

## Avant de commencer
- Un compte gestionnaire (ressource précédente).
- Un numéro Mobile Money qui peut payer (le prix est affiché avant de valider).

## Les 6 étapes (le schéma)
1. **Page Exercices** : chaque année a son statut (En attente, Actif, Clôturé) et ses totaux.
2. **« Nouvel exercice »** : saisissez une date de début dans l'année voulue et une date de fin. L'application retient l'année de la date de début et fixe l'exercice du 1er janvier au 31 décembre.
3. **Devise de paiement et pack** : Starter 50 USD, Business 120 USD, Premium 200 USD par an (ou l'équivalent en CDF). Le prix « Abonnement annuel » se met à jour tout de suite.
4. **Téléphone Mobile Money** (obligatoire si le prix n'est pas zéro) et **code promo** facultatif : le prix réduit s'affiche immédiatement.
5. **« Créer et payer »** : une demande de paiement part vers le téléphone, à confirmer avec le code secret.
6. **L'exercice passe en « Actif »** à la confirmation. Sinon : « Vérifier le paiement » ; en cas d'échec : « Relancer le paiement ».

## Ce qu'il faut savoir (vérifié)
- **Un seul exercice par année calendaire.** Message : « Un exercice pour cette année calendaire existe déjà. » Si un paiement a échoué, relancez-le depuis la carte de l'exercice au lieu d'en créer un autre.
- **Le pack vaut pour l'exercice choisi, jusqu'au 31 décembre**, même si vous souscrivez en cours d'année : il ne couvre pas douze mois glissants.
- **Code promo à 100 %** : le bouton devient « Activer l'exercice offert » et l'exercice s'active sans paiement.
- **Numéro trop court** (moins de 8 caractères) : « Numéro de téléphone invalide. »
- **Relancer** : seul un exercice « En attente » peut être payé ; sinon « Seul un exercice en attente peut être payé ».
- **Vérifier le paiement** : « Aucun paiement en attente pour cet exercice » s'il n'y a rien à vérifier ; « Exercice déjà actif » s'il l'est déjà.
- L'exercice non payé peut encore être corrigé (dates) ou supprimé s'il n'a aucune opération.
- Le guide actuel disait « Choisissez l'année » : l'écran demande en réalité deux dates. Le texte du guide a été corrigé.

## Trois cas d'utilisation (histoires fictives, Kinshasa)

**Cas 1 : ouvrir l'exercice de l'année dès le lancement.**
*Histoire fictive.* Mama Joséphine vient de créer son compte pour sa boutique de Matete. Elle ouvre la page Exercices, clique sur « Nouvel exercice », saisit le 1er janvier de l'année, choisit Starter à 50 USD, tape son numéro Mobile Money et clique sur « Créer et payer ». Elle confirme sur son téléphone : l'exercice passe en Actif et elle peut créer sa boutique.

**Cas 2 : payer en francs congolais avec un code promo.**
*Histoire fictive.* Papa Didier, à Ngaba, préfère payer en CDF. Il choisit la devise « Franc congolais », saisit le code reçu d'un autre commerçant et voit le prix réduit s'afficher avant de valider. Il sait ainsi exactement ce qui sera prélevé sur son téléphone.

**Cas 3 : prendre le pack Business pour plusieurs boutiques.**
*Histoire fictive.* Grâce Mukendi, à Limete, prévoit trois boutiques. Dans le tiroir, elle choisit Business à 120 USD, qui permet jusqu'à cinq boutiques, plutôt que Starter, limité à une boutique. Elle lit la mention « jusqu'au 31 décembre » et comprend que le pack couvre l'année en cours.
