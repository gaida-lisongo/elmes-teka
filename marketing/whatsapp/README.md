# WhatsApp Business ELMES-TEKA

> Textes à recopier dans l'application WhatsApp Business et connaissances de l'agent IA (Meta Business Agent).
> Toute session qui modifie le parcours d'invitation met à jour ce dossier.

| Fichier | Où le mettre |
|---|---|
| `profil.md` | Paramètres > Outils professionnels > Profil d'entreprise |
| `catalogue.md` | Outils > Catalogue (collection « Événements ») |
| `agent-connaissances.md` | Outils > Agent IA > Connaissances > Fichiers et liens (exporter en PDF ou copier dans une note) |

## Ce que l'agent IA intégré peut et ne peut pas faire

L'agent Meta Business Agent de l'application répond à partir de ses connaissances (fichiers, liens, page Facebook, site, anciennes discussions). Il **ne peut pas** appeler la base ELMES-TEKA : il ne crée pas de demande, ne génère pas de QR et ne valide pas de présence. Ces actions passent par le site, via le lien qu'il envoie.

Parcours retenu (validé par le fondateur le 14/12/2026) :

1. Le prospect remplit le formulaire du site (depuis une publicité), puis appuie sur « Confirmer sur WhatsApp » : WhatsApp reçoit le message pré-rempli « Bonjour ELMES-TEKA, je suis … Je viens de demander mon invitation au TEKA-Talk … ».
2. L'agent IA reconnaît ce message, remercie et félicite, puis demande au prospect de choisir son invitation dans le catalogue : Gold (devant), Argent (milieu) ou Bronze (fond), toutes gratuites.
3. Le prospect ouvre le catalogue lui-même, choisit sa fiche et appuie sur son lien (`/evenements/{slug}/place/{gold|argent|bronze}`). Il indique son numéro WhatsApp (ou il est déjà dans le lien avec `?tel=`) : sa demande est retrouvée, la place enregistrée, le statut passe de « Demande » à « Invité ». C'est la qualification principale : formulaire, message, choix.
4. L'agent reconnaît la fiche envoyée dans la discussion, remercie et félicite pour ce choix, annonce que l'équipe envoie l'invitation.
5. Le fondateur ouvre `/platform/evenements` > l'événement : la colonne **Place** affiche le choix et un bouton **Confirmer**. En une action : demande « Confirmée », WhatsApp s'ouvre avec le message de confirmation et le lien du QR. (Si l'invité n'a pas utilisé le lien, choisir la place dans la liste fait la même chose.)
6. À l'entrée, l'équipe scanne le QR : la page d'invitation affiche le nom et la place, « Accueil : marquer présent » valide la présence en base.

Une personne qui écrit sans avoir rempli le formulaire n'existe pas en base : l'agent lui envoie d'abord le lien du formulaire.

Pourquoi le QR porte un code d'invitation et non « numéro + titre de l'événement » : un lien construit avec le numéro serait devinable (n'importe qui connaissant un numéro pourrait fabriquer le QR) et afficherait le numéro en clair dans l'URL. Le code d'invitation existe déjà, il est aléatoire et il est relié en base au numéro et à l'événement : le scan retrouve exactement la même personne.

## Développé (14/12/2026)

- Champ `place` (GOLD, ARGENT, BRONZE) sur la demande d'invitation (`src/lib/models/EventRequest.ts`).
- Action `confirmRequestPlace` (`src/actions/events.actions.ts`) et colonne « Place » dans `/platform/evenements/[id]`.
- Place affichée sur la page d'invitation (vue de l'accueil au scan).
- Lien des fiches du catalogue `/evenements/[slug]/place/[place]` (action publique `choosePlace`) : valide la place et passe la demande à « Invité », sans afficher le QR.
