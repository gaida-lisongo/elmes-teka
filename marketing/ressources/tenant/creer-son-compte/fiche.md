# Créer mon compte en 3 étapes

Ressource S1/S16 : gestionnaire. Texte vérifié dans le code (`SignUpForm.tsx`, `auth.actions.ts`, `plans.ts`) et sur l'écran réel `/signup`. Aucun compte n'a été créé pour la prise : le formulaire est rempli avec des valeurs fictives et jamais envoyé.

Pack : tous. Rôle : gestionnaire (les vendeurs n'ont pas à s'inscrire : leurs comptes sont créés depuis le menu Agents). Chemin : site › Commencer (`/signup`).
Page du guide : https://elmes-teka.vercel.app/guide/creer-son-compte

## Avant de commencer
- Une adresse e-mail et un numéro de téléphone qui ne servent pas déjà à un autre compte.
- Le nom de votre activité. Pas de RCCM ? Les documents sont facultatifs.

## Les 6 étapes (le schéma)
1. **Choisissez votre pack** (Starter 50 $/an, Business 120 $/an, Premium 200 $/an). Ce choix prépare la souscription, il ne paie rien : le paiement se confirme à l'ouverture de l'exercice.
2. **Identité** : pseudo, téléphone, e-mail. « Suivant » vérifie que l'e-mail et le téléphone sont libres.
3. **Votre activité** : désignation, type (entreprise, entrepreneur individuel, organisation), titre de présentation, description. Logo et document : facultatifs.
4. **Mot de passe** : 8 caractères au minimum, avec une majuscule, une minuscule et un chiffre, à saisir deux fois. Photo de profil facultative.
5. **Code** parrainage ou promo, s'il y en a un (réduction sur le premier abonnement).
6. **« Créer le compte »** : vous arrivez sur le tableau de bord, vide tant que vous n'avez pas ouvert d'exercice.

## Ce qu'il faut savoir (vérifié)
- **Titre et description de présentation sont obligatoires** (la description : au moins 10 caractères), même si le guide dit « une courte présentation ».
- **Le pack se choisit dès l'étape 1** ; le guide actuel ne le mentionne pas.
- **E-mail déjà utilisé** : « Cette adresse e-mail est déjà utilisée par un autre compte. » Ne recréez pas un compte : utilisez « mot de passe oublié » sur la page de connexion.
- **Messages d'erreur courants** : « Le pseudo est obligatoire », « Le telephone est invalide », « L'e-mail est invalide », « La confirmation ne correspond pas ».
- **Le formulaire n'a pas encore tous ses accents** à l'écran (« Telephone », « Creer le compte ») : à corriger côté interface, sans effet sur le fonctionnement.
- Créer un compte ne coûte rien et ne donne pas accès aux boutiques : il faut ensuite ouvrir un exercice (ressource suivante).

## Trois cas d'utilisation (histoires fictives, Kinshasa)

**Cas 1 : une boutique de quartier, sans papiers.**
*Histoire fictive.* Mama Joséphine tient une petite boutique à Matete. Elle n'a ni RCCM ni logo. Elle remplit son pseudo, son numéro et son e-mail, présente sa boutique en deux phrases, laisse le document facultatif vide et crée son mot de passe. Son compte est ouvert en quelques minutes.

**Cas 2 : arriver avec un code de parrainage.**
*Histoire fictive.* Papa Didier, grossiste à Ngaba, a reçu d'un autre commerçant un code de parrainage. À la dernière étape, il le saisit dans « Code de parrainage ou code promo ». Il sait que ce code donne droit à une réduction sur son premier abonnement, qu'il confirmera à l'ouverture de son exercice.

**Cas 3 : un e-mail déjà utilisé.**
*Histoire fictive.* Grâce Mukendi, qui vend des pagnes à Limete, tape son e-mail à l'étape 1 et lit « Cette adresse e-mail est déjà utilisée par un autre compte ». Elle se souvient d'avoir déjà créé un compte l'an dernier. Au lieu d'en recréer un, elle retourne à la page de connexion et utilise « mot de passe oublié ».
