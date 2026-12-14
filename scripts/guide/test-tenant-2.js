// Test réel du parcours gestionnaire, passe 2 : ACTIONS (créer, modifier, archiver, exporter).
// Données de test uniquement, toutes préfixées « TEST-DOC ». Aucun paiement, aucun SMS envoyé.
// Usage : node scripts/guide/test-tenant-2.js [section ...]
//   sections : promo article vendeur treso immo exports profil   (défaut : toutes)
// CLAUDE_AGENT_TENANT_PASS requis (jamais affiché, jamais écrit). Aucune capture du formulaire de connexion.
const fs = require('fs'); const path = require('path');
const { open, BASE } = require('./lib');
const OUT = path.resolve(__dirname, '../../marketing/ressources/tenant/_tests/passe2');
const DL = process.env.PASSE2_DL || '/tmp/passe2-dl'; // téléchargements hors dépôt
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(DL, { recursive: true });
const LOG = OUT + '/passe2.json';
const log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};
const only = process.argv.slice(2);
const want = (s) => !only.length || only.includes(s);

let page, ctx, n = 0, current = null;
const go = async (u) => { await page.goto(BASE + u, { waitUntil: 'networkidle' }); await page.waitForTimeout(900); };
const dlg = () => page.locator('[role=dialog]').last();
const btn = (root, name) => root.getByRole('button', { name }).first();
const field = (root, label) => root.locator(`xpath=.//label[contains(normalize-space(.),"${label}")]/following::*[self::input or self::select or self::textarea][1]`).first();
const dialogs = [];
const shot = async (id, label) => { const f = `${id}-${label}.png`; await page.screenshot({ path: `${OUT}/${f}` }); (current.shots ||= []).push(f); return f; };
const txt = async (root) => ((await (root || page.locator('body')).innerText()).replace(/\n{2,}/g, '\n'));
const note = (k, v) => { (current.notes ||= {})[k] = v; console.log('   ', k, '=>', String(v).replace(/\s+/g, ' ').slice(0, 220)); };
async function run(id, name, fn) {
  current = log[id] = { parcours: name, statut: 'prêt', shots: [], notes: {} };
  console.log('##', id, name);
  try { await fn(); } catch (e) { current.statut = 'en erreur'; current.erreur = e.message.split('\n')[0].slice(0, 200); console.log('   ERREUR', current.erreur); try { await shot(id, 'erreur'); } catch {} }
  fs.writeFileSync(LOG, JSON.stringify(log, null, 1));
}
const toastText = async () => (await page.locator('[role=alert], [class*=error-], [class*=success-]').allInnerTexts()).map(s => s.trim()).filter(Boolean).join(' | ');

(async () => {
  const o = await open('tenant'); page = o.page; ctx = o.ctx;
  page.on('dialog', async (d) => { dialogs.push(d.message()); (current && ((current.confirms ||= []).push(d.message()))); await d.accept(); });
  ctx.setDefaultTimeout(15000);

  // ───────────── Promotion ─────────────
  if (want('promo')) await run('P01', 'Promotion TESTDOC20 : créer, retrouver, modifier, audience, archiver', async () => {
    await go('/clients'); await shot('P01', '01-liste');
    await btn(page, /Nouvelle promotion/).click(); await dlg().waitFor();
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(1200);
    note('envoi_vide', (await toastText()) || (await txt(dlg())).slice(-300)); await shot('P01', '02-formulaire-vide-erreur');
    const inputs = dlg().locator('input[type=text],textarea,input[type=number]');
    await inputs.nth(0).fill('TEST-DOC Promotion'); await inputs.nth(1).fill('TESTDOC20');
    await inputs.nth(2).fill('Promotion de test pour la documentation'); await inputs.nth(3).fill('20'); await inputs.nth(4).fill('2');
    await shot('P01', '03-formulaire-rempli');
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(2500);
    note('apres_creation_dialogue_ouvert', await dlg().isVisible().catch(() => false)); note('toast', await toastText());
    await go('/clients');
    const card = page.locator('article', { hasText: 'TESTDOC20' }).first();
    await card.waitFor(); note('carte', (await txt(card)).replace(/\n/g, ' / ')); await shot('P01', '04-dans-la-liste');
    // modifier
    await btn(card, /^Modifier$/).click(); await dlg().waitFor(); await page.waitForTimeout(500);
    note('modif_titre', (await txt(dlg())).split('\n')[0]); note('modif_champs', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 300));
    const i2 = dlg().locator('input[type=text],textarea,input[type=number]');
    await i2.nth(0).fill('TEST-DOC Promotion modifiée'); await i2.nth(3).fill('25');
    await shot('P01', '05-modification');
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(2500); await go('/clients');
    const card2 = page.locator('article', { hasText: 'TESTDOC20' }).first(); note('carte_apres_modif', (await txt(card2)).replace(/\n/g, ' / '));
    await shot('P01', '06-apres-modification');
    if (!/modifiée/.test(await txt(card2))) current.statut = 'incomplet';
    // remettre 20 %
    await btn(card2, /^Modifier$/).click(); await dlg().waitFor();
    await dlg().locator('input[type=number]').first().fill('20'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(2500);
    // audience
    await go('/clients/TESTDOC20'); await page.waitForTimeout(1200);
    note('audience', (await txt()).replace(/\n/g, ' / ').slice(0, 1500)); await shot('P01', '07-audience');
    note('audience_boutons', (await page.getByRole('button').allInnerTexts()).map(s => s.trim()).filter(Boolean).join(' | '));
    note('audience_champs', (await page.locator('main input,main textarea,main select').evaluateAll(e => e.map(x => `${x.tagName}:${x.type}:${x.placeholder || x.value}`.slice(0, 80)))).join(' | '));
  });
  if (want('promo-aud')) await run('P01a', 'Promotion TESTDOC20 : écran d\'envoi du SMS (sans envoyer)', async () => {
    await go('/clients/TESTDOC20'); await page.waitForTimeout(800);
    note('compteurs', (await txt()).replace(/\n/g, ' / ').slice(330, 700)); await shot('P01a', '01-audience');
    const cb = page.locator('input[type=checkbox]').first(); await cb.check(); await page.waitForTimeout(500);
    note('bouton_envoi', (await page.getByRole('button', { name: /^Envoyer/ }).innerText()) + ' | actif=' + (await page.getByRole('button', { name: /^Envoyer/ }).isEnabled()));
    note('message_par_defaut', await page.locator('textarea').inputValue()); await shot('P01a', '02-un-client-selectionne-sans-envoi');
    await cb.uncheck(); // AUCUN clic sur « Envoyer » ni sur « Recharger » (SMS et paiement interdits)
    await page.mouse.wheel(0, 700); await page.waitForTimeout(500); await shot('P01a', '03-liste-clients-eligibles');
  });
  if (want('promo-clean')) await run('P01c', 'Promotion TESTDOC20 : archiver (nettoyage)', async () => {
    await go('/clients');
    const card = page.locator('article', { hasText: 'TESTDOC20' }).first();
    if (!(await card.count())) { note('etat', 'absente'); return; }
    await shot('P01c', '01-avant-archivage');
    await card.getByRole('button', { name: 'Archiver' }).click(); await page.waitForTimeout(2500); await go('/clients');
    note('confirm', (current.confirms || []).join(' | ')); note('encore_visible', await page.locator('article', { hasText: 'TESTDOC20' }).count());
    await shot('P01c', '02-apres-archivage');
  });

  // ───────────── Article ─────────────
  const prodCard = (t) => page.locator('div').filter({ hasText: t }).filter({ has: page.getByRole('button', { name: 'Archiver' }) }).last();
  const download = async (clickFn, label) => {
    const t0 = Date.now();
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }).catch(() => null), clickFn()]);
    if (!d) return null;
    const f = path.join(DL, label + '-' + d.suggestedFilename()); await d.saveAs(f);
    const r = { fichier: d.suggestedFilename(), octets: fs.statSync(f).size, ms: Date.now() - t0 }; return r;
  };
  if (want('article')) await run('A01', 'Article TEST-DOC : créer (3 étapes), retrouver, modifier, exporter les ventes, archiver, supprimer', async () => {
    await go('/products'); await shot('A01', '01-liste');
    await btn(page, /Nouvel article|Nouveau produit/).click(); await dlg().waitFor();
    await btn(dlg(), /Suivant/).click(); await page.waitForTimeout(600);
    note('etape1_vide_puis_suivant', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 200)); await shot('A01', '02-etape1-vide-suivant');
    await btn(dlg(), /Retour/).click(); await page.waitForTimeout(400);
    const t = dlg().locator('input[type=text]'); await t.nth(0).fill('TEST-DOC Article'); await t.nth(1).fill('TEST-DOC');
    await shot('A01', '03-etape1-rempli');
    await btn(dlg(), /Suivant: Tarification/).click(); await page.waitForTimeout(500);
    note('etape2_defaut', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 250));
    // Constat de la 1re exécution : « Creer le produit » avec montant 0 réussit (aucune validation du prix) -> preuve A01-04-prix-zero-accepte.png
    await dlg().locator('input[type=number]').first().fill('10'); await dlg().locator('select').first().selectOption('USD');
    await shot('A01', '05-etape2-prix-usd');
    note('boutons_etape2', (await dlg().getByRole('button').allInnerTexts()).join(' | '));
    await btn(dlg(), /Suivant: Presentation/).click(); await page.waitForTimeout(500);
    await dlg().locator('textarea').fill('Article de test pour la documentation'); await shot('A01', '06-etape3-description');
    await btn(dlg(), /Creer le produit/).click(); await page.waitForTimeout(3000);
    note('dialogue_ouvert_apres_creation', await dlg().isVisible().catch(() => false)); note('message', (await txt(dlg()).catch(() => '')).slice(-200));
    await go('/products'); const c = prodCard('TEST-DOC Article'); await c.waitFor(); note('carte', (await txt(c)).replace(/\n/g, ' / ').slice(0, 300)); await shot('A01', '07-dans-la-liste');
    // modifier
    await btn(c, /Modifier/).click(); await dlg().waitFor(); await page.waitForTimeout(500);
    note('modif_champs', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 300));
    const e = dlg().locator('input[type=text]'); await e.nth(0).fill('TEST-DOC Article modifié');
    await dlg().locator('input[type=number]').first().fill('12'); await shot('A01', '08-modification');
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000); await go('/products');
    const c2 = prodCard('TEST-DOC Article modifié'); note('carte_apres_modif', (await txt(c2)).replace(/\n/g, ' / ').slice(0, 300)); await shot('A01', '09-apres-modification');
    // export ventes
    const ex = await download(() => btn(c2, /Ventes/).click(), 'article-test-doc');
    note('export_ventes_article_test', ex ? JSON.stringify(ex) : 'aucun téléchargement : ' + (await toastText()).slice(0, 150)); await page.waitForTimeout(800); await shot('A01', '10-export-ventes');
    // archiver
    await btn(c2, /Archiver/).click(); await page.waitForTimeout(2500); note('confirm_archiver', (current.confirms || []).join(' | '));
    await go('/products'); note('visible_apres_archivage', await page.getByText('TEST-DOC Article modifié').count()); await shot('A01', '11-apres-archivage');
  });
  if (want('article-clean')) await run('A01c', 'Article TEST-DOC : supprimer (nettoyage)', async () => {
    await go('/products?status=ARCHIVED'); await shot('A01c', '00-filtre-archives');
    note('filtre_texte', (await txt()).slice(0, 400).replace(/\n/g, ' / '));
    let c = prodCard('TEST-DOC Article');
    if (!(await c.count())) { await go('/products'); c = prodCard('TEST-DOC Article'); }
    if (!(await c.count())) { note('etat', 'absent'); return; }
    await btn(c, /Supprimer/).click(); await page.getByText('Confirmer la suppression').waitFor(); note('modale', 'Confirmer la suppression / Etes-vous sur de vouloir supprimer ce produit ? / Annuler / Supprimer'); await shot('A01c', '01-confirmation-suppression');
    await page.getByRole('button', { name: 'Supprimer', exact: true }).last().click(); await page.waitForTimeout(3000); await go('/products');
    note('restant', await page.getByText('TEST-DOC Article').count()); await shot('A01c', '02-apres-suppression');
  });

  // ───────────── Vendeur (agent) ─────────────
  const agentCard = (t) => page.locator('div.rounded-2xl').filter({ hasText: t }).filter({ has: page.getByRole('button', { name: /^Voir( la fiche)?$/ }) }).first();
  if (want('vendeur')) await run('V01', 'Vendeur TEST-DOC : créer, retrouver, modifier, affecter, retirer, suspendre, supprimer', async () => {
    const pwd = 'Td1-' + require('crypto').randomBytes(8).toString('hex'); // aléatoire, jamais affiché ni écrit
    await go('/agents'); await shot('V01', '01-liste');
    await btn(page, /Nouvel agent/).click(); await dlg().waitFor(); await page.waitForTimeout(600); await shot('V01', '02-recherche-ou-creation');
    await btn(dlg(), /Cr[ée]er un nouvel utilisateur/).click(); await page.waitForTimeout(500);
    await btn(dlg(), /Cr[ée]er l'agent/).click(); await page.waitForTimeout(1500);
    note('envoi_vide', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 500)); await shot('V01', '03-formulaire-vide-erreurs');
    await field(dlg(), 'Pseudo').fill('TEST-DOC Vendeur'); await field(dlg(), 'phone').fill('+243800000099');
    await field(dlg(), 'Email').fill('test-doc-vendeur@elmes-test.dev'); await field(dlg(), 'Mot de passe').fill('abc');
    await btn(dlg(), /Cr[ée]er l'agent/).click(); await page.waitForTimeout(1500);
    note('mot_de_passe_faible', (await txt(dlg())).replace(/\n/g, ' / ').slice(-250)); await shot('V01', '04-mot-de-passe-faible');
    await field(dlg(), 'Mot de passe').fill(pwd);
    await field(dlg(), 'Mot de passe').evaluate(el => { el.type = 'password'; });
    await shot('V01', '05-formulaire-rempli');
    await btn(dlg(), /Cr[ée]er l'agent/).click(); await page.waitForTimeout(3500);
    note('apres_creation', (await dlg().isVisible().catch(() => false)) ? (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 400) : 'dialogue fermé'); await shot('V01', '06-apres-creation');
    await go('/agents'); let c = agentCard('TEST-DOC Vendeur'); await c.waitFor(); note('carte', (await txt(c)).replace(/\n/g, ' / ')); await shot('V01', '07-dans-la-liste');
    // modifier
    await btn(c, /^Modifier$/).click(); await dlg().waitFor(); await page.waitForTimeout(500); note('modif_champs', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 250));
    await field(dlg(), 'Pseudo').fill('TEST-DOC Vendeur modifié'); await shot('V01', '08-modification');
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000); await go('/agents');
    c = agentCard('TEST-DOC Vendeur'); note('carte_apres_modif', (await txt(c)).replace(/\n/g, ' / ')); await shot('V01', '09-apres-modification');
    // affecter
    await btn(c, /Affecter (à un point de vente|boutique)/).click(); await dlg().waitFor(); await page.waitForTimeout(500);
    note('options_boutique', (await dlg().locator('option').allInnerTexts()).join(' | ')); await dlg().locator('select').selectOption({ index: 1 }); await shot('V01', '10-affectation');
    await btn(dlg(), /^Affecter$/).click(); await page.waitForTimeout(3000); await go('/agents');
    c = agentCard('TEST-DOC Vendeur'); note('carte_apres_affectation', (await txt(c)).replace(/\n/g, ' / ')); await shot('V01', '11-apres-affectation');
    // retirer
    const rb = btn(c, /Retirer boutique/); if (!(await rb.count())) { const more = btn(c, /Plus d'actions/); if (await more.count()) { await more.click(); } } const rb2 = (await rb.count()) ? rb : c.locator('ul[role=menu] li').filter({ hasText: /Retirer du point de vente/ }).first(); if (await rb2.count()) { await rb2.click(); await page.waitForTimeout(2500); note('confirm_retirer', (current.confirms || []).join(' | ')); await go('/agents'); c = agentCard('TEST-DOC Vendeur'); note('carte_apres_retrait', (await txt(c)).replace(/\n/g, ' / ')); await shot('V01', '12-apres-retrait'); }
    // suspendre
    await btn(c, /Suspendre/).click(); await page.waitForTimeout(2500); await go('/agents'); c = agentCard('TEST-DOC Vendeur');
    note('apres_suspension', (await txt(c)).replace(/\n/g, ' / ')); await shot('V01', '13-suspendu');
    await btn(c, /^Activer$/).click(); await page.waitForTimeout(2500); await go('/agents'); c = agentCard('TEST-DOC Vendeur');
    note('apres_reactivation', (await txt(c)).replace(/\n/g, ' / '));
  });
  if (want('vendeur-clean')) await run('V01c', 'Vendeur TEST-DOC : supprimer (nettoyage)', async () => {
    await go('/agents'); const c = agentCard('TEST-DOC Vendeur'); if (!(await c.count())) { note('etat', 'absent'); return; }
    await btn(c, /Supprimer/).click(); await page.getByText('Confirmer la suppression').waitFor();
    note('modale', 'Confirmer la suppression / Etes-vous sur de vouloir supprimer cet agent ? Cette action est irreversible.'); await shot('V01c', '01-confirmation-suppression');
    await page.getByRole('button', { name: 'Supprimer', exact: true }).last().click(); await page.waitForTimeout(3000);
    note('message', (await page.locator('p.text-error-500').allInnerTexts()).join(' | ')); await go('/agents');
    note('restant', await page.getByText('TEST-DOC Vendeur').count()); await shot('V01c', '02-apres-suppression');
  });

  // ───────────── Trésorerie ─────────────
  const row = (t) => page.locator('tr').filter({ hasText: t }).first();
  const rowText = async (t) => { const r = row(t); return (await r.count()) ? (await txt(r)).replace(/\n/g, ' / ') : 'introuvable'; };
  const submitEmpty = async (id, key) => { await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(1500); note(key, (await dlg().locator('p.text-error-500, .text-error-500').allInnerTexts()).join(' | ') || (await txt(dlg())).slice(-200)); await shot(id, '02-envoi-vide-erreur'); };
  const blocked = async (id) => { // dialogue encore ouvert après « Enregistrer » = l'application a refusé
    if (!(await dlg().isVisible().catch(() => false))) return false;
    const m = (await dlg().locator('.text-error-500').allInnerTexts()).join(' | ');
    note('message_application', m); current.statut = 'en erreur'; await shot(id, '03b-refus-apres-enregistrer'); return true;
  };
  const rowButtons = async (t) => (await row(t).getByRole('button').allInnerTexts()).map(x => x.trim()).filter(Boolean).join(' | ') || 'aucune action';
  {
    if (want('treso') || want('T01')) await run('T01', 'Liquidités : ajouter une entrée TEST-DOC (modifier/supprimer ?)', async () => {
      await go('/liquidites/2026'); await shot('T01', '01-liste');
      await btn(page, /Ajouter/).click(); await dlg().waitFor(); await submitEmpty('T01', 'envoi_vide');
      await field(dlg(), 'Libellé').fill('TEST-DOC Entrée de liquidités'); await field(dlg(), 'Type').selectOption('ENTRÉE'); await field(dlg(), 'Devise').selectOption('USD');
      await field(dlg(), 'Montant').fill('5'); await field(dlg(), 'Date de l').fill('2026-12-14'); await field(dlg(), 'Description').fill('TEST-DOC');
      await shot('T01', '03-formulaire-rempli'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000);
      if (await blocked('T01')) return;
      note('dialogue_ouvert_apres', await dlg().isVisible().catch(() => false)); await go('/liquidites/2026');
      note('ligne', await rowText('TEST-DOC')); note('actions_ligne', await rowButtons('TEST-DOC')); await shot('T01', '04-dans-la-liste');
      if (!(await row('TEST-DOC').count())) current.statut = 'incomplet';
      note('modifier_supprimer', (await row('TEST-DOC').getByRole('button').count()) ? 'boutons présents' : 'aucun bouton Modifier ni Supprimer dans la ligne');
    });
    if (want('treso') || want('T02')) await run('T02', 'Créances : ajouter une créance TEST-DOC puis « Recouvrée »', async () => {
      await go('/creances/2026'); const before = await page.locator('tbody tr td:first-child').allInnerTexts(); await shot('T02', '01-liste');
      await btn(page, /Ajouter/).click(); await dlg().waitFor(); await submitEmpty('T02', 'envoi_vide');
      note('options_client', (await dlg().locator('option').allInnerTexts()).join(' | '));
      await dlg().locator('select').first().selectOption({ index: 1 }); await dlg().locator('input[type=number]').fill('5'); await dlg().locator('select').nth(1).selectOption('USD');
      await dlg().locator('input[type=date]').fill('2026-12-31'); await dlg().locator('textarea').fill('TEST-DOC créance de test');
      await shot('T02', '03-formulaire-rempli'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000);
      if (await blocked('T02')) return;
      await go('/creances/2026'); const after = await page.locator('tbody tr td:first-child').allInnerTexts(); const ref = after.find(r => !before.includes(r));
      note('reference_creee', ref || 'aucune nouvelle ligne'); if (!ref) { current.statut = 'incomplet'; return; }
      note('ligne', await rowText(ref)); note('actions_ligne', await rowButtons(ref)); await shot('T02', '04-dans-la-liste');
      await row(ref).getByRole('button', { name: /Recouvrée/ }).click(); await page.waitForTimeout(2500); note('confirm', (current.confirms || []).join(' | '));
      await go('/creances/2026'); note('ligne_apres', await rowText(ref)); await shot('T02', '05-recouvree');
    });
    if (want('treso') || want('T03')) await run('T03', 'Dettes : ajouter une dette TEST-DOC puis « Remboursée »', async () => {
      await go('/dettes/2026'); await shot('T03', '01-liste');
      await btn(page, /Ajouter/).click(); await dlg().waitFor(); await submitEmpty('T03', 'envoi_vide');
      await field(dlg(), 'Nom du fournisseur').fill('TEST-DOC Fournisseur'); await field(dlg(), 'Téléphone fournisseur').fill('+243800000098');
      await field(dlg(), 'Désignation').fill('TEST-DOC dette de test'); await field(dlg(), 'Montant').fill('5'); await field(dlg(), 'Devise').selectOption('USD');
      await field(dlg(), "Date d'échéance").fill('2026-12-31'); await field(dlg(), 'Description').fill('TEST-DOC');
      await shot('T03', '03-formulaire-rempli'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000);
      if (await blocked('T03')) return;
      await go('/dettes/2026'); note('ligne', await rowText('TEST-DOC')); note('actions_ligne', await rowButtons('TEST-DOC')); await shot('T03', '04-dans-la-liste');
      if (!(await row('TEST-DOC').count())) { current.statut = 'incomplet'; return; }
      await row('TEST-DOC').getByRole('button', { name: /Remboursée/ }).click(); await page.waitForTimeout(2500); note('confirm', (current.confirms || []).join(' | '));
      await go('/dettes/2026'); note('ligne_apres', await rowText('TEST-DOC')); await shot('T03', '05-remboursee');
    });
    if (want('treso') || want('T04')) await run('T04', 'Fonds propres : ajouter un apport TEST-DOC', async () => {
      await go('/fonds'); await shot('T04', '01-liste');
      if (await row('TEST-DOC').count()) { note('etat', 'apport TEST-DOC déjà présent : pas de nouvelle création (aucune suppression possible)'); return; }
      await btn(page, /Ajouter/).click(); await dlg().waitFor(); await submitEmpty('T04', 'envoi_vide');
      note('types', (await field(dlg(), 'Type').locator('option').allInnerTexts()).join(' | '));
      await field(dlg(), 'Libellé').fill('TEST-DOC Apport de fonds'); await field(dlg(), 'Type').selectOption({ index: 0 }); await field(dlg(), 'Devise').selectOption('USD');
      await field(dlg(), 'Montant').fill('5'); await field(dlg(), 'Date de l').fill('2026-12-14'); await field(dlg(), 'Description').fill('TEST-DOC');
      await shot('T04', '03-formulaire-rempli'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000);
      await go('/fonds'); note('ligne', await rowText('TEST-DOC')); note('actions_ligne', await rowButtons('TEST-DOC')); await shot('T04', '04-dans-la-liste');
      if (!(await row('TEST-DOC').count())) current.statut = 'incomplet';
    });
  }

  // ───────────── Immobilisation ─────────────
  if (want('immo-clean')) await run('I01c', 'Immobilisation TEST-DOC : supprimer les restes (nettoyage)', async () => {
    await go('/immobilisations'); let k = 0;
    while (await row('TEST-DOC').count() && k++ < 5) { await row('TEST-DOC').locator('button').nth(1).click(); await page.waitForTimeout(2500); await go('/immobilisations'); }
    note('supprimes', k); note('restant', await page.getByText('TEST-DOC').count()); await shot('I01c', '01-apres-nettoyage');
  });
  if (want('immo')) await run('I01', 'Immobilisation TEST-DOC : créer (2 étapes), modifier, supprimer', async () => {
    await go('/immobilisations'); await shot('I01', '01-liste');
    await btn(page, /Ajouter/).click(); await dlg().waitFor();
    await btn(dlg(), /^Suivant$/).click(); await page.waitForTimeout(1000);
    note('etape1_vide_puis_suivant', (await dlg().locator('.text-error-500').allInnerTexts()).join(' | ') || (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 200)); await shot('I01', '02-etape1-vide-erreur');
    await field(dlg(), 'Désignation').fill('TEST-DOC Immobilisation'); await field(dlg(), 'Catégorie').selectOption('MATERIEL'); await field(dlg(), 'Description').fill('TEST-DOC');
    await shot('I01', '03-etape1-rempli'); await btn(dlg(), /^Suivant$/).click(); await page.waitForTimeout(800);
    note('etape2_defaut', (await txt(dlg())).replace(/\n/g, ' / ').slice(0, 250));
    // Constat de la 1re exécution : « Enregistrer » à l'étape 2 sans rien saisir CRÉE le bien (valeur 0, 1 an, date du jour) -> preuve I01-04-etape2-vide-enregistre.png
    await field(dlg(), "Valeur d'achat").fill('100'); await field(dlg(), 'Durée de vie').fill('5'); await field(dlg(), "Date d'acquisition").fill('2026-12-14');
    await shot('I01', '05-etape2-rempli'); await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000);
    if (await blocked('I01')) return;
    await go('/immobilisations'); note('ligne', await rowText('TEST-DOC')); await shot('I01', '06-dans-la-liste');
    if (!(await row('TEST-DOC').count())) { current.statut = 'incomplet'; return; }
    // modifier (icône crayon)
    await row('TEST-DOC').locator('button').first().click(); await dlg().waitFor(); await page.waitForTimeout(500);
    note('modif_titre', (await txt(dlg())).split('\n')[0]); await field(dlg(), 'Désignation').fill('TEST-DOC Immobilisation modifiée');
    note('statuts', (await field(dlg(), 'Statut').locator('option').allInnerTexts()).join(' | ')); await shot('I01', '07-modification-etape1');
    await btn(dlg(), /^Suivant$/).click(); await page.waitForTimeout(600); await field(dlg(), "Valeur d'achat").fill('150'); await shot('I01', '08-modification-etape2');
    await btn(dlg(), /Enregistrer/).click(); await page.waitForTimeout(3000); await go('/immobilisations');
    note('ligne_apres_modif', await rowText('TEST-DOC')); await shot('I01', '09-apres-modification');
    // supprimer (icône corbeille)
    await row('TEST-DOC').locator('button').nth(1).click(); await page.waitForTimeout(2500); note('confirm', (current.confirms || []).join(' | '));
    await go('/immobilisations'); note('restant', await page.getByText('TEST-DOC').count()); await shot('I01', '10-apres-suppression');
  });

  // ───────────── Exports Business / Premium ─────────────
  if (want('exports')) {
    await run('E01', 'Export Excel du journal (Exercices)', async () => {
      await go('/annees'); await shot('E01', '01-exercices');
      const b2026 = page.locator('div').filter({ hasText: 'Slug: 2026' }).filter({ has: page.getByRole('button', { name: /Exporter le journal/ }) }).last().getByRole('button', { name: /Exporter le journal/ });
      note('bouton_2026_actif', await b2026.isEnabled());
      const b2025 = page.locator('div').filter({ hasText: 'Slug: 2025' }).filter({ has: page.getByRole('button', { name: /Exporter le journal/ }) }).last().getByRole('button', { name: /Exporter le journal/ });
      note('bouton_2025_starter_actif', await b2025.isEnabled()); note('bouton_2025_infobulle', (await b2025.getAttribute('title')) || '');
      const r = await download(() => b2026.click(), 'journal-2026'); note('telechargement', r ? JSON.stringify(r) : 'aucun téléchargement'); await page.waitForTimeout(800);
      note('message_ecran', (await page.locator('.text-error-500, [class*=warning-]').allInnerTexts()).join(' | ')); await shot('E01', '02-apres-clic-export');
      if (!r) current.statut = 'en erreur';
    });
    await run('E02', 'Export des ventes d\'un article (Articles › Ventes)', async () => {
      await go('/products'); const c = prodCard('Laptop HP ProBook 450 G9'); await c.waitFor(); await shot('E02', '01-articles');
      const r = await download(() => btn(c, /Ventes/).click(), 'ventes-laptop'); note('telechargement', r ? JSON.stringify(r) : 'aucun téléchargement'); await page.waitForTimeout(800); await shot('E02', '02-apres-clic-ventes');
      if (!r) current.statut = 'en erreur';
    });
    await run('E03', 'Dossier de financement PDF (Journal › Dossier PDF)', async () => {
      await go('/comptabilite/journal'); await shot('E03', '01-journal');
      const r = await download(() => btn(page, /Dossier PDF/).click(), 'dossier'); note('telechargement', r ? JSON.stringify(r) : 'aucun téléchargement'); await page.waitForTimeout(800);
      note('message_ecran', (await page.locator('.text-error-500, p.text-red-600, [class*=error-]').allInnerTexts()).join(' | ')); await shot('E03', '02-apres-clic-dossier');
      if (!r) current.statut = 'en erreur';
    });
  }

  // ───────────── Profil ─────────────
  if (want('profil')) await run('F01', 'Profil : modifier le pseudo puis remettre la valeur d\'origine', async () => {
    await go('/profile'); await shot('F01', '01-profil');
    const ps = field(page, 'Pseudo'); const orig = await ps.inputValue(); note('pseudo_origine', orig); note('champs', (await page.locator('main input').evaluateAll(e => e.map(x => `${x.type}${x.disabled || x.readOnly ? ':lecture seule' : ''}`))).join(' | '));
    let restored = false;
    try {
      await ps.fill(''); await btn(page, /^Enregistrer$/).click(); await page.waitForTimeout(2000);
      note('pseudo_vide', (await page.locator('.text-error-500, .text-error-600, [class*=error-]').allInnerTexts()).join(' | ')); await shot('F01', '02-pseudo-vide-erreur');
      await ps.fill(orig + ' TEST-DOC'); await shot('F01', '03-pseudo-modifie');
      await btn(page, /^Enregistrer$/).click(); await page.waitForTimeout(2500);
      note('message_succes', (await page.locator('[class*=success-]').allInnerTexts()).join(' | ')); await shot('F01', '04-apres-enregistrement');
      await go('/profile'); note('pseudo_apres_rechargement', await field(page, 'Pseudo').inputValue());
    } finally {
      await go('/profile'); const p2 = field(page, 'Pseudo');
      if ((await p2.inputValue()) !== orig) { await p2.fill(orig); await btn(page, /^Enregistrer$/).click(); await page.waitForTimeout(2500); }
      await go('/profile'); restored = (await field(page, 'Pseudo').inputValue()) === orig; note('pseudo_restaure', restored); await shot('F01', '05-valeur-restauree');
      if (!restored) current.statut = 'en erreur';
    }
  });
  await o.browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
