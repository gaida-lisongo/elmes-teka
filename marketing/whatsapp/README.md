# WhatsApp Business ELMES-TEKA

> Textes à recopier dans l'application WhatsApp Business et connaissances de l'agent IA (Meta Business Agent).
> Toute session qui modifie le parcours d'invitation met à jour ce dossier.

| Fichier | Où le mettre |
|---|---|
| `profil.md` | Paramètres > Outils professionnels > Profil d'entreprise |
| `catalogue.md` | Outils > Catalogue (collection « Événements ») |
| `reponses-rapides.md` | Outils > Réponses rapides (/choix-place, /merci, /relance…) |
| `agent-connaissances.md` | Outils > Agent IA > Connaissances > Fichiers et liens (exporter en PDF ou copier dans une note) |

## Ce que l'agent IA intégré peut et ne peut pas faire

L'agent Meta Business Agent de l'application répond à partir de ses connaissances (fichiers, liens, page Facebook, site, anciennes discussions). Il **ne peut pas** appeler la base ELMES-TEKA : il ne crée pas de demande, ne génère pas de QR et ne valide pas de présence. Ces actions passent par le site, via le lien qu'il envoie.

Parcours retenu (validé par le fondateur le 14/12/2026) :

1. Le prospect remplit le formulaire du site, puis appuie sur « Confirmer sur WhatsApp » : WhatsApp reçoit « Bonjour ELMES-TEKA, je suis … (commune), numero 0XXXXXXXXX. Je viens de demander mon invitation au TEKA-Talk … ».
2. Message d'accueil de l'agent IA : remerciement, explication de la génération de l'invitation et des 3 types (Gold devant, Argent milieu, Bronze fond, tous gratuits), question « laquelle choisissez-vous ? ».
3. Le prospect choisit sa fiche dans le catalogue (ou répond son choix). L'agent crée son lien personnel `/evenements/{slug}/place/{gold|argent|bronze}?tel={numero}` avec le numéro du premier message et le lui envoie.
4. Le prospect ouvre le lien : sans rien saisir, le système retrouve sa demande, génère sa place (statut « Invité ») et affiche le bouton « Retourner sur WhatsApp » avec le message « J'ai valide ma place Gold au TEKA-Talk … [prénom] ».
5. L'agent reconnaît ce message, félicite et promet un très bon moment ; il annonce l'envoi du QR par l'équipe.
5 bis. Le fondateur ouvre `/platform/evenements` > l'événement : colonne **Place**, bouton **Confirmer**. Demande « Confirmée », WhatsApp s'ouvre avec le message et le lien du QR : appuyer sur Envoyer.
6. À l'entrée, l'équipe scanne le QR : la page d'invitation affiche le nom et la place, « Accueil : marquer présent » valide la présence en base.

Une personne qui écrit sans avoir rempli le formulaire n'existe pas en base : l'agent lui envoie d'abord le lien du formulaire.

Pourquoi le QR porte un code d'invitation et non « numéro + titre de l'événement » : un lien construit avec le numéro serait devinable (n'importe qui connaissant un numéro pourrait fabriquer le QR) et afficherait le numéro en clair dans l'URL. Le code d'invitation existe déjà, il est aléatoire et il est relié en base au numéro et à l'événement : le scan retrouve exactement la même personne.

## Développé (14/12/2026)

- Champ `place` (GOLD, ARGENT, BRONZE) sur la demande d'invitation (`src/lib/models/EventRequest.ts`).
- Action `confirmRequestPlace` (`src/actions/events.actions.ts`) et colonne « Place » dans `/platform/evenements/[id]`.
- Place affichée sur la page d'invitation (vue de l'accueil au scan).
- Lien des fiches du catalogue `/evenements/[slug]/place/[place]` (action publique `choosePlace`) : valide la place et passe la demande à « Invité », sans afficher le QR.

## Nouvel événement : ce qu'il faut mettre à jour

L'agent et le site fonctionnent pour tous les événements. Pour chaque nouveau TEKA-Talk :

1. **Plateforme** : créer l'événement dans `/platform/evenements` et le passer à « Ouvert ». Le slug (adresse web) est choisi à la création.
2. **Connaissances de l'agent** (`agent-connaissances.md`) : copier le bloc « Événement 1 » dans « Événements ouverts », le renommer (Événement 2…) et remplir titre exact, slug, date, horaires, lieu, places, pour qui, contenu, à apporter, phrase de félicitation. Le titre doit être identique à celui de la plateforme : l'agent le retrouve dans les messages automatiques.
3. **Événement passé** : déplacer son bloc dans « Événements terminés » (titre et date suffisent).
4. **PDF et schéma** : `python3 marketing/whatsapp/docs-src/build.py` (nécessite `pip install markdown`), puis remplacer le fichier dans l'agent (Outils > Agent IA > Connaissances).
5. **Catalogue** : 3 fiches par événement (Gold, Argent, Bronze), nommées « TEKA-Talk [date courte] · Place Gold (devant) »…, lien `https://elmes-teka.vercel.app/evenements/[slug]/place/gold` (argent, bronze). Retirer les fiches des événements terminés.

