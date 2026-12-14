const TMP_ROOT = process.env.GUIDE_TMP || require('path').join(require('os').tmpdir(), 'elmes-guide');
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const M = require('./motion');
const BASE = 'https://elmes-teka.vercel.app';
const RAW = require('path').join(TMP_ROOT, 'raw');
fs.mkdirSync(RAW, { recursive: true });
const VP = { width: 1280, height: 800 };
const dlg = (p) => p.locator('[role=dialog]').last();
const B = (p, name) => p.locator('button').filter({ hasText: name }).first();
// Action d'une carte : bouton direct (ancienne version) ou entrée du menu « Plus » (nouvelle version).
const BA = async (p, name) => {
  const d = B(p, name);
  if (await d.isVisible().catch(() => false)) return d;
  await B(p, /Plus/).first().click(); await p.waitForTimeout(300);
  return p.locator('ul[role=menu] li').filter({ hasText: name }).first();
};
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await M.install(p); await p.waitForTimeout(700); };
const safe = async (label, fn) => { try { await fn(); } catch (e) { console.log('  step fail', label, e.message.split('\n')[0]); } };


// Masque (flou) le nom du compte de démonstration, les téléphones et les identifiants techniques : rien de personnel dans une publication.
const MASK = `(() => { const run = () => {
  document.querySelectorAll('header *').forEach((e) => { if (e.children.length === 0 && /Claude Agent/.test(e.textContent || '')) (e.closest('button') || e).style.filter = 'blur(7px)'; });
  document.querySelectorAll('p,span,div,td').forEach((e) => { if (e.children.length === 0 && /\\+?243\\d{6,}|[0-9a-f]{8}-[0-9a-f]{4}-/.test(e.textContent || '')) e.style.filter = 'blur(6px)'; });
  document.querySelectorAll('p,span,div').forEach((e) => { if (e.children.length === 0 && /^(Commande|Paiement|Reference|Référence) ?:/i.test((e.textContent || '').trim())) e.style.filter = 'blur(6px)'; });
}; setInterval(run, 200); run(); })();`;
// Durées de la voix off (secondes) : une scène dure au moins le temps de sa phrase.
const VO = (() => { try { return JSON.parse(fs.readFileSync(process.env.VO_FILE || process.env.PROMO_VO || '', 'utf8')); } catch { return []; } })();
// Code de la promotion de démonstration. Un code archivé reste réservé : pour refaire la prise, PROMO_CODE=RETOUR20B.
const CODE = process.env.PROMO_CODE || 'RETOUR20';
const holdUntil = async (p, t0, i) => { const rest = (t0 + (VO[i] || 0) * 1000 + 450) - Date.now(); if (rest > 0) await p.waitForTimeout(rest); };

const SCENES = {
  vente: { role: 'saler', run: async (p) => {
    await go(p, '/commandes/2026');
    await M.title(p, 'Vendeur', 'Enregistrer une vente', 'Client, articles, facture : en 30 secondes');
    await M.caption(p, 'Vos ventes : chiffre d’affaires, panier moyen et statut de chaque vente', 'Étape 1 · L’écran des ventes');
    await safe('stats', () => M.ring(p, p.locator('text=PANIER MOYEN').first().locator('xpath=..'), 1600));
    await M.click(p, B(p, 'Nouvelle vente'));
    await M.caption(p, 'Recherchez le client par nom ou téléphone… ou créez-le en 2 secondes', 'Étape 2 · Le client');
    await safe('client', async () => { await M.type(p, dlg(p).locator('input').first(), 'Marie'); await p.waitForTimeout(1500); await M.click(p, dlg(p).getByText('Marie-Claire Nsimba').first()); });
    await M.caption(p, 'Ajoutez les articles : le stock disponible est vérifié automatiquement', 'Étape 3 · Les articles');
    await safe('produit', async () => { await M.type(p, p.locator('input[placeholder*="Rechercher un produit"]'), 'Chaise'); await p.waitForTimeout(1800); await M.click(p, dlg(p).getByText('Chaise de bureau', { exact: false }).first()); });
    await p.waitForTimeout(800);
    await M.caption(p, 'Contrôlez le résumé : réduction du client appliquée automatiquement', 'Étape 4 · Validation');
    await safe('resume', () => M.click(p, B(p, 'Voir le resume')));
    await safe('valider', () => M.ring(p, B(p, 'Valider la vente'), 1800));
    await M.caption(p, '« Valider la vente » : le stock baisse et le gestionnaire est prévenu en temps réel. Puis « Facture » pour le client.', 'Résultat');
    await p.waitForTimeout(2600);
  } },
  exercice: { role: 'tenant', run: async (p) => {
    await go(p, '/annees');
    await M.title(p, 'Gestionnaire', 'Ouvrir son exercice', 'L’abonnement annuel payé par Mobile Money');
    await M.caption(p, 'Chaque année de gestion est un exercice : en attente, actif ou clôturé', 'Étape 1 · Vos exercices');
    await p.waitForTimeout(1200);
    await M.click(p, B(p, 'Nouvel exercice'));
    await M.caption(p, 'Choisissez l’année : l’exercice va du 1er janvier au 31 décembre', 'Étape 2 · La période');
    await safe('dates', async () => { const i = dlg(p).locator('input[type=date]'); await M.moveTo(p, i.nth(0)); await i.nth(0).fill('2027-01-01'); await M.moveTo(p, i.nth(1)); await i.nth(1).fill('2027-12-31'); });
    await M.caption(p, 'Votre numéro Mobile Money et, si vous en avez un, votre code promo', 'Étape 3 · Le paiement');
    await safe('phone', () => M.type(p, dlg(p).locator('input[placeholder*="243"]').first(), '0812345678'));
    await safe('prix', () => M.ring(p, dlg(p).getByText('Abonnement annuel').locator('xpath=..'), 1800));
    await safe('payer', () => M.ring(p, B(p, /Cr[ée]er et payer/i), 1600));
    await M.caption(p, 'Validez la demande reçue sur votre téléphone : l’exercice s’active tout seul dès la confirmation', 'Résultat');
    await p.waitForTimeout(2600);
  } },
  article: { role: 'tenant', run: async (p) => {
    await go(p, '/products');
    await M.title(p, 'Gestionnaire', 'Créer ses articles', 'Un catalogue unique, des prix en USD et en CDF');
    await M.caption(p, 'Votre catalogue : catégories, prix, historique des ventes par article', 'Étape 1 · Le catalogue');
    await p.waitForTimeout(1200);
    await M.click(p, B(p, /Nouvel article|Nouveau produit/));
    await M.caption(p, 'Désignation, catégorie et prix : le vendeur ne pourra pas les modifier', 'Étape 2 · La fiche article');
    await safe('designation', () => M.type(p, dlg(p).locator('input').nth(0), 'Pagne Wax 6 yards'));
    await safe('categorie', () => M.type(p, dlg(p).locator('input').nth(1), 'Textile'));
    await safe('enregistrer', () => M.ring(p, dlg(p).locator('button').last(), 1500));
    await M.caption(p, 'Associez ensuite l’article aux boutiques qui le vendent, puis approvisionnez le stock', 'Et après ?');
    await p.waitForTimeout(2400);
  } },
  'points-de-vente': { role: 'tenant', run: async (p) => {
    await go(p, '/stores');
    await M.title(p, 'Gestionnaire', 'Gérer ses points de vente', 'Chaque boutique : ses vendeurs, ses articles, son stock');
    await M.caption(p, 'Toutes vos boutiques et leurs actions', 'Étape 1 · Vos boutiques');
    await p.waitForTimeout(1000);
    await M.click(p, B(p, /^\s*Voir( le détail)?\s*$/));
    await M.caption(p, 'La fiche : vendeurs, articles en stock, chiffre d’affaires et résultat', 'Étape 2 · Suivre une boutique');
    await p.waitForTimeout(2600);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    await M.click(p, await BA(p, /Associer (des )?(produits|articles)/));
    await M.caption(p, 'Choisissez l’exercice et les articles vendus dans cette boutique', 'Étape 3 · Associer les articles');
    await p.waitForTimeout(2600);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    await safe('capitaux', async () => M.ring(p, await BA(p, /G[ée]rer les capitaux/i), 1500));
    await M.caption(p, '« Gérer les capitaux » : le capital investi, pour mesurer la rentabilité', 'Étape 4 · Le capital');
    await p.waitForTimeout(2200);
  } },
  agents: { role: 'tenant', run: async (p) => {
    await go(p, '/agents');
    await M.title(p, 'Gestionnaire', 'Ajouter ses vendeurs', 'Un compte par vendeur, une boutique par vendeur');
    await M.caption(p, 'Vos agents, leur boutique et leur statut', 'Étape 1 · Vos agents');
    await p.waitForTimeout(1200);
    await M.click(p, B(p, 'Nouvel agent'));
    await M.caption(p, 'Recherchez un utilisateur existant ou créez son compte : pseudo, téléphone, e-mail, mot de passe', 'Étape 2 · Le compte');
    await p.waitForTimeout(2800);
    await p.keyboard.press('Escape'); await p.waitForTimeout(600);
    await safe('suspendre', () => M.ring(p, B(p, 'Suspendre'), 1500));
    await M.caption(p, 'Un vendeur qui part ? Suspendez-le : son historique reste intact', 'Bon à savoir');
    await p.waitForTimeout(2200);
  } },
  depense: { role: 'saler', run: async (p) => {
    await go(p, '/depenses/2026');
    await M.title(p, 'Vendeur et gestionnaire', 'Déclarer une dépense', 'Le vendeur déclare, le gestionnaire valide');
    await M.caption(p, 'Les dépenses de la boutique et leur statut', 'Étape 1 · Vos dépenses');
    await p.waitForTimeout(1200);
    await M.click(p, B(p, /Nouvelle d[ée]pense/i));
    await M.caption(p, 'Une ligne par dépense : libellé, montant, observation', 'Étape 2 · La déclaration');
    await safe('libelle', () => M.type(p, dlg(p).locator('input[placeholder*="Libelle"]').first(), 'Transport marchandises'));
    await safe('montant', () => M.type(p, dlg(p).locator('input[placeholder="Montant"]').first(), '15000'));
    await safe('envoyer', () => M.ring(p, dlg(p).locator('button').last(), 1500));
    await M.caption(p, 'Le gestionnaire reçoit la demande dans sa cloche de notifications et l’approuve', 'Résultat');
    await p.waitForTimeout(2600);
  } },
  stock: { role: 'saler', run: async (p) => {
    await go(p, '/stocks/2026');
    await M.title(p, 'Vendeur et gestionnaire', 'Approvisionner le stock', 'Aucune entrée en stock sans validation');
    await M.caption(p, 'Vos demandes d’approvisionnement et leur statut', 'Étape 1 · Vos demandes');
    await p.waitForTimeout(1200);
    await M.click(p, B(p, 'Nouvelle demande'));
    await M.caption(p, 'Sélectionnez les articles et les quantités, ajoutez un motif', 'Étape 2 · La demande');
    await p.waitForTimeout(2800);
    await M.caption(p, 'Le stock de la boutique ne change qu’après validation du gestionnaire', 'Résultat');
    await p.waitForTimeout(2400);
  } },
  promotion: { role: 'tenant', mask: true, run: async (p, mark) => {
    const card = () => p.locator('article', { hasText: CODE }).first();
    await go(p, '/clients');
    let t = Date.now(); mark(0);
    await M.title(p, 'Gestionnaire', 'Lancer une promotion à -20 %', 'Étape par étape, depuis le menu Clients', 5900);
    await holdUntil(p, t, 0);
    t = Date.now(); mark(1);
    await M.caption(p, 'Vos clients qui achètent, les inactifs, et vos promotions', 'Étape 1 · Le menu Clients');
    await safe('metrics', () => M.ring(p, p.getByText('Total clients').locator('xpath=..'), 1800));
    await safe('menu', () => M.ring(p, p.locator('a[href="/clients"]').first(), 1500));
    mark('1fin'); await holdUntil(p, t, 1);
    t = Date.now(); mark(2);
    await M.caption(p, 'Cliquez sur « Nouvelle promotion »', 'Étape 2 · Nouvelle promotion');
    await M.click(p, B(p, 'Nouvelle promotion'));
    mark('2fin'); await holdUntil(p, t, 2);
    t = Date.now(); mark(3);
    await M.caption(p, 'Désignation, code, description, réduction de 20 % et nombre minimum de produits déjà achetés', 'Étape 3 · Le formulaire');
    const f = dlg(p).locator('input[type=text],textarea,input[type=number]');
    await safe('designation', () => M.type(p, f.nth(0), 'Retour des clients'));
    await safe('code', () => M.type(p, f.nth(1), CODE));
    await safe('description', () => M.type(p, f.nth(2), 'Réduction pour les clients qui ne sont pas revenus'));
    await safe('reduction', async () => { await M.moveTo(p, f.nth(3)); await f.nth(3).fill('20'); await p.waitForTimeout(400); });
    await safe('seuil', async () => { await M.moveTo(p, f.nth(4)); await f.nth(4).fill('2'); await p.waitForTimeout(400); });
    mark('3fin'); await holdUntil(p, t, 3);
    t = Date.now(); mark(4);
    await M.caption(p, 'Enregistrez, puis « Voir les clients »', 'Étape 4 · Enregistrer');
    await safe('enregistrer', () => M.click(p, B(dlg(p), 'Enregistrer')));
    await p.waitForTimeout(1500);
    if (process.env.PROMO_DEBUG) await p.screenshot({ path: process.env.GUIDE_TMP + '/after-save.png' });
    await safe('voir', async () => { await M.click(p, card().getByText('Voir les clients').first()); await p.waitForURL(new RegExp('/clients/' + CODE), { timeout: 15000 }); await p.waitForLoadState('networkidle'); });
    mark('4fin'); await holdUntil(p, t, 4);
    t = Date.now(); mark(5);
    await M.caption(p, 'La liste des clients éligibles : cochez ceux que vous voulez récompenser', 'Étape 5 · Les clients');
    await p.waitForTimeout(800);
    await safe('cocher1', () => M.click(p, p.locator('input[type=checkbox]').nth(0)));
    await safe('cocher2', () => M.click(p, p.locator('input[type=checkbox]').nth(1)));
    mark('5fin'); await holdUntil(p, t, 5);
    t = Date.now(); mark(6);
    await M.caption(p, 'Relisez le message : nom, code et réduction se remplissent seuls. 30 crédits SMS = 2 USD', 'Étape 5 · Le SMS');
    await safe('message', () => M.ring(p, p.locator('textarea').first(), 2600));
    await safe('recharger', () => M.ring(p, B(p, 'Recharger'), 2200));
    await safe('envoyer', () => M.ring(p, B(p, 'Envoyer à'), 2600));
    mark('6fin'); await holdUntil(p, t, 6);
    t = Date.now(); mark(7);
    await M.title(p, 'À la caisse', 'La réduction s’applique toute seule', 'Pour les clients qui ont reçu le SMS', 5900);
    await holdUntil(p, t, 7);
    mark(8);
  }, after: async (ctx) => {
    const p = await ctx.newPage();
    p.on('dialog', (d) => d.accept());
    await p.goto(BASE + '/clients', { waitUntil: 'networkidle' });
    const c = p.locator('article', { hasText: CODE }).first();
    if (await c.count()) { await c.locator('button').last().click(); await p.waitForTimeout(2500); }
    await p.goto(BASE + '/clients', { waitUntil: 'networkidle' });
    console.log('  nettoyage :', CODE, 'encore visible =', await p.locator('article', { hasText: CODE }).count());
  } },
  compte: { role: 'public', run: async (p, mark) => {
    // Aucun compte n'est créé : le formulaire est rempli avec des valeurs fictives, jamais envoyé.
    await go(p, '/signup');
    const inp = () => p.locator('form input:not([type=file])');
    let t = Date.now(); mark(0);
    await M.title(p, 'Gestionnaire', 'Créer mon compte en 3 étapes', 'Sans technicien, depuis le site ELMES-TEKA', 5900);
    await holdUntil(p, t, 0);
    t = Date.now(); mark(1);
    await M.caption(p, 'Choisissez votre pack : il prépare votre abonnement', 'Étape 1 · Votre pack');
    await safe('pack', () => M.ring(p, p.locator('#preferred-plan'), 2200));
    mark('1fin'); await holdUntil(p, t, 1);
    t = Date.now(); mark(2);
    await M.caption(p, 'Pseudo, téléphone et e-mail : ils servent à vous connecter', 'Étape 1 · Identité');
    await safe('pseudo', () => M.type(p, inp().nth(0), 'Mama Joséphine'));
    await safe('tel', () => M.type(p, inp().nth(1), '0800000000'));
    await safe('mail', () => M.type(p, inp().nth(2), 'josephine@exemple.test'));
    await safe('suivant1', () => M.click(p, B(p, 'Suivant')));
    await p.waitForTimeout(1500);
    mark('2fin'); await holdUntil(p, t, 2);
    t = Date.now(); mark(3);
    await M.caption(p, 'Nom de l’activité, titre et courte présentation. Logo et documents : facultatifs', 'Étape 2 · Votre entreprise');
    await safe('designation', () => M.type(p, inp().nth(0), 'Boutique Mama Joséphine'));
    await safe('titre', () => M.type(p, inp().nth(1), 'Vente de produits de première nécessité'));
    await safe('descr', () => M.type(p, p.locator('form textarea').first(), 'Boutique de quartier à Matete : riz, huile, savon et boissons.'));
    await safe('doc', () => M.ring(p, p.getByText('Document facultatif').locator('xpath=..'), 2000));
    await safe('suivant2', () => M.click(p, B(p, 'Suivant')));
    await p.waitForTimeout(1500);
    mark('3fin'); await holdUntil(p, t, 3);
    t = Date.now(); mark(4);
    await M.caption(p, 'Mot de passe : 8 caractères, une majuscule, une minuscule, un chiffre', 'Étape 3 · Sécurité');
    await safe('mdp', () => M.type(p, inp().nth(0), 'Exemple2026'));
    await safe('conf', () => M.type(p, inp().nth(1), 'Exemple2026'));
    mark('4fin'); await holdUntil(p, t, 4);
    t = Date.now(); mark(5);
    await M.caption(p, 'Un code de parrainage ou un code promo ? Saisissez-le ici', 'Étape 3 · Le code');
    await safe('code', () => M.ring(p, inp().nth(2), 2600));
    mark('5fin'); await holdUntil(p, t, 5);
    t = Date.now(); mark(6);
    await M.caption(p, 'Cliquez sur « Créer le compte » : vous arrivez sur votre tableau de bord', 'Étape 3 · Terminer');
    await safe('creer', () => M.ring(p, B(p, 'Creer le compte').or(B(p, 'Créer le compte')), 2800));
    mark('6fin'); await holdUntil(p, t, 6);
    t = Date.now(); mark(7);
    await M.title(p, 'Et ensuite', 'Ouvrir votre exercice', 'Le guide ELMES-TEKA vous accompagne pas à pas', 5900);
    await holdUntil(p, t, 7);
    mark(8);
  } },
  'exercice-payer': { role: 'tenant', mask: true, run: async (p, mark) => {
    // Rien n'est payé : le tiroir est rempli puis refermé sans cliquer sur « Créer et payer ».
    await go(p, '/annees');
    let t = Date.now(); mark(0);
    await M.title(p, 'Gestionnaire', 'Ouvrir mon exercice et payer', 'Votre année de gestion, payée par Mobile Money', 5900);
    await holdUntil(p, t, 0);
    t = Date.now(); mark(1);
    await M.caption(p, 'Chaque année est un exercice : en attente, actif ou clôturé', 'Étape 1 · La page Exercices');
    await safe('liste', () => M.ring(p, p.getByText('Total exercices').locator('xpath=..'), 2200));
    await safe('nouvel', () => M.ring(p, B(p, 'Nouvel exercice'), 2200));
    mark('1fin'); await holdUntil(p, t, 1);
    t = Date.now(); mark(2);
    await M.caption(p, 'Une date de début dans l’année voulue : l’exercice va du 1er janvier au 31 décembre', 'Étape 2 · La période');
    await safe('ouvrir', () => M.click(p, B(p, 'Nouvel exercice')));
    await safe('dates', async () => { const i = dlg(p).locator('input[type=date]'); await M.moveTo(p, i.nth(0)); await i.nth(0).fill('2027-01-01'); await p.waitForTimeout(500); await M.moveTo(p, i.nth(1)); await i.nth(1).fill('2027-12-31'); await p.waitForTimeout(500); });
    mark('2fin'); await holdUntil(p, t, 2);
    t = Date.now(); mark(3);
    await M.caption(p, 'Devise de paiement et pack : le prix annuel s’affiche tout de suite', 'Étape 3 · Le pack');
    await safe('devise', () => M.ring(p, dlg(p).locator('select').nth(0), 1600));
    await safe('pack', async () => { const s2 = dlg(p).locator('select').nth(1); await M.moveTo(p, s2); await s2.selectOption({ index: 1 }); await p.waitForTimeout(1500); await s2.selectOption({ index: 0 }); await p.waitForTimeout(1200); });
    await safe('prix', async () => { const r = dlg(p).getByText('Abonnement annuel').locator('xpath=..'); await r.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await M.ring(p, r, 2200); });
    mark('3fin'); await holdUntil(p, t, 3);
    t = Date.now(); mark(4);
    await M.caption(p, 'Votre numéro Mobile Money et, si vous en avez un, un code promo', 'Étape 4 · Le paiement');
    await safe('phone', () => M.type(p, dlg(p).locator('input[placeholder*="243"]').first(), '+243800000000'));
    await safe('promo', () => M.ring(p, dlg(p).locator('input[placeholder="Optionnel"]'), 2400));
    mark('4fin'); await holdUntil(p, t, 4);
    t = Date.now(); mark(5);
    await M.caption(p, 'Créer et payer : confirmez la demande reçue sur votre téléphone', 'Étape 5 · La confirmation');
    await safe('payer', async () => { const b = B(p, /Cr[ée]er et payer/i); await b.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await M.ring(p, b, 3000); });
    mark('5fin'); await holdUntil(p, t, 5);
    t = Date.now(); mark(6);
    await p.keyboard.press('Escape'); await p.waitForTimeout(900);
    await M.caption(p, 'Pas d’activation ? « Vérifier le paiement ». En cas d’échec : « Relancer le paiement »', 'Étape 6 · Après le paiement');
    await safe('verif', async () => { const b = p.getByText('Vérifier le paiement').first(); await b.scrollIntoViewIfNeeded(); await M.ring(p, b, 2400); });
    await safe('relance', () => M.ring(p, p.getByText('Relancer le paiement').first(), 2400));
    mark('6fin'); await holdUntil(p, t, 6);
    t = Date.now(); mark(7);
    await M.title(p, 'Et ensuite', 'Créer vos boutiques', 'Le guide ELMES-TEKA vous accompagne pas à pas', 5900);
    await holdUntil(p, t, 7);
    mark(8);
  } },
  supervision: { role: 'tenant', run: async (p) => {
    await go(p, '/dashboard');
    await M.title(p, 'Gestionnaire', 'Superviser en temps réel', 'Toutes vos boutiques sur un seul écran');
    await M.caption(p, 'Les chiffres du jour : ventes, dépenses, résultat', 'Étape 1 · Le tableau de bord');
    await safe('kpi', () => M.ring(p, p.getByText('CA du jour').locator('xpath=..'), 1500));
    await M.caption(p, 'Les demandes à valider arrivent dans la cloche', 'Étape 2 · Les notifications');
    await safe('cloche', () => M.click(p, p.locator('header button.relative.flex.h-11.w-11').nth(1)));
    await p.waitForTimeout(2200);
    await p.keyboard.press('Escape'); await p.mouse.click(700, 500); await p.waitForTimeout(500);
    await M.caption(p, 'Parrainez d’autres entrepreneurs et payez moins votre abonnement', 'Étape 3 · Le parrainage');
    await safe('parrain', async () => { const card = p.locator('div.rounded-2xl:has-text("Parrainez")').first(); await card.scrollIntoViewIfNeeded(); await M.ring(p, card, 1800); });
    await safe('wa', () => M.ring(p, p.getByText('Partager sur WhatsApp'), 1400));
    await p.waitForTimeout(1400);
  } },
};

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
  const browser = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY } });
  for (const name of names) {
    const sc = SCENES[name];
    const ctx = await browser.newContext({ ...(sc.role === 'public' ? {} : { storageState: require('path').join(TMP_ROOT, `${sc.role}.json`) }), viewport: VP, locale: 'fr-FR', timezoneId: 'Africa/Kinshasa', recordVideo: { dir: RAW, size: VP } });
    await ctx.addInitScript(() => { try { localStorage.setItem('theme', 'light'); } catch {} });
    if (sc.mask) await ctx.addInitScript(MASK);
    const p = await ctx.newPage();
    const t0 = Date.now();
    // L'écran-titre marque le début utile de la vidéo
    const origTitle = M.title;
    let start = 0;
    M.title = async (...args) => { if (!start) start = (Date.now() - t0) / 1000; return origTitle(...args); };
    console.log('rec', name);
    const marks = {}; const mark = (k) => { marks[k] = +(((Date.now() - t0) / 1000).toFixed(2)); };
    try { await sc.run(p, mark); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
    if (Object.keys(marks).length) fs.writeFileSync(require('path').join(RAW, name + '.marks.json'), JSON.stringify({ start, marks }));
    M.title = origTitle;
    const v = p.video();
    await ctx.close();
    if (sc.after) { const c2 = await browser.newContext({ ...(sc.role === 'public' ? {} : { storageState: require('path').join(TMP_ROOT, `${sc.role}.json`) }), viewport: VP, locale: 'fr-FR' }); try { await sc.after(c2); } catch (e) { console.log('  nettoyage échoué', e.message.split('\n')[0]); } await c2.close(); }
    const src = await v.path();
    // Coupe le chargement initial (avant l'écran-titre) puis encode en H.264
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, start + 0.15)), '-i', src, '-c:v', 'libx264', '-preset', 'medium', '-crf', '26', '-pix_fmt', 'yuv420p', '-r', '30', '-an', `${RAW}/${name}.mp4`]);
    fs.unlinkSync(src);
    console.log('  ->', name + '.mp4');
  }
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
