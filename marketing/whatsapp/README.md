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

Parcours retenu (en attente de validation du fondateur, voir la fin du fichier) :

1. Le prospect écrit sur WhatsApp (souvent depuis une publicité).
2. L'agent présente l'atelier et demande la place souhaitée : **Gold** (devant), **Argent** (milieu), **Bronze** (fond). Toutes sont gratuites.
3. L'agent envoie le lien de la place choisie : `…/evenements/quand-le-patron-sort-la-caisse-maigrit?place=gold&utm_source=whatsapp` (puis `argent` ou `bronze`).
4. Sur la page, le prospect confirme son numéro WhatsApp et répond aux 3 questions courtes (commune, métier, nombre de vendeurs).
5. Le serveur enregistre la demande avec la place, émet aussitôt le code d'invitation et affiche la page d'invitation avec son QR. Le lien de cette page est envoyé aussi par WhatsApp.
6. À l'entrée, l'équipe scanne le QR : la page d'invitation s'ouvre, « Accueil : marquer présent » retrouve la demande en base et enregistre la présence.

Pourquoi le QR porte un code d'invitation et non « numéro + titre de l'événement » : un lien construit avec le numéro serait devinable (n'importe qui connaissant un numéro pourrait fabriquer le QR) et afficherait le numéro en clair dans l'URL. Le code d'invitation existe déjà, il est aléatoire et il est relié en base au numéro et à l'événement : le scan retrouve exactement la même personne.

## À développer (après validation)

- Champ `place` (GOLD, ARGENT, BRONZE) sur la demande d'invitation, lu depuis le lien.
- Invitation immédiate pour le parcours WhatsApp tant qu'il reste des places (50), le fondateur gardant la possibilité de refuser dans `/platform/evenements`.
- Place affichée sur la page d'invitation, sur le QR et dans la liste de l'accueil.
