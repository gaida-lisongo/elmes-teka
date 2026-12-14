// Test réel du parcours gestionnaire, passe 1 : lecture seule (aucun formulaire validé).
// Usage : node scripts/guide/test-tenant.js   (CLAUDE_AGENT_TENANT_PASS requis, jamais affiché)
const fs = require('fs'); const path = require('path');
const { open, BASE } = require('./lib');
const OUT = path.resolve(__dirname, '../../marketing/ressources/tenant/_tests');
fs.mkdirSync(OUT + '/preuves', { recursive: true });
const results = [];
const go = async (p, u) => { const r = await p.goto(BASE + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); return r?.status(); };
const btn = (p, n) => p.getByRole('button', { name: n }).first();
// Action d'une carte : bouton direct (ancienne version) ou entrée du menu « Plus » (nouvelle version).
const act = async (p, name) => {
  const direct = btn(p, name);
  if (await direct.isVisible().catch(() => false)) return direct.click();
  await btn(p, /Plus d'actions/).click();
  await p.locator('ul[role=menu] li').filter({ hasText: name }).first().click();
};
const dlg = (p) => p.locator('[role=dialog]').last();
const bodyText = (p) => p.locator('body').innerText();

const STEPS = [
  ['S1-inscription', '/signup', null, ['Pseudo', 'Commencer|Créer|Inscription'], 'public'],
  ['S1-connexion-oubli', '/recover', null, ['mot de passe|Récup|compte'], 'public'],
  ['S16-onboarding', '/onboarding', null, ['activité|Starter|exercice']],
  ['S12-dashboard', '/dashboard', null, ['Tableau de bord|Dashboard|Chiffre|Parrainez']],
  ['S15-profil', '/profile', null, ['Pseudo', 'Matricule']],
  ['S2-exercices', '/annees', null, ['Exercice']],
  ['S2-exercice-creer', '/annees', async (p) => { await btn(p, /Nouvel exercice/).click(); await dlg(p).waitFor(); }, ['Date de d[ée]but|Code promo']],
  ['S2b-formule', '/annees', async (p) => { await btn(p, /Gérer la formule|Changer de formule|Upgrade/i).click({ timeout: 4000 }); await dlg(p).waitFor(); }, ['Business|Premium']],
  ['S3-boutiques', '/stores', null, ['Point|boutique|Boutique']],
  ['S3-boutique-creer', '/stores', async (p) => { await btn(p, /Nouveau point de vente/).click(); await dlg(p).waitFor(); }, ['D[ée]signation']],
  ['S3-boutique-articles', '/stores', async (p) => { await act(p, /Associer (des )?(produits|articles)/); await dlg(p).waitFor(); await p.waitForTimeout(1200); }, ['Produits|Exercice']],
  ['S3-boutique-capital', '/stores', async (p) => { await act(p, /capitaux/i); await dlg(p).waitFor(); await p.waitForTimeout(1200); }, ['Capital|Montant']],
  ['S3-boutique-fiche', '/stores', async (p) => { await btn(p, /^Voir( le détail)?/).click(); await dlg(p).waitFor(); await p.waitForTimeout(1500); }, ['Agents|Produits']],
  ['S4-articles', '/products', null, ['Article|Produit|produit']],
  ['S4-article-creer', '/products', async (p) => { await btn(p, /Nouvel article|Nouveau produit/).click(); await dlg(p).waitFor(); }, ['D[ée]signation']],
  ['S5-agents', '/agents', null, ['Agent']],
  ['S5-agent-creer', '/agents', async (p) => { await btn(p, /Nouvel agent/).click(); await dlg(p).waitFor(); await p.waitForTimeout(900); }, ['Pseudo|Recherchez']],
  ['S8-stocks', '/stocks', null, ['Stock']],
  ['S9-clients', '/clients', null, ['Client']],
  ['S9-promotion-creer', '/clients', async (p) => { await btn(p, /Nouvelle promotion/).click(); await dlg(p).waitFor(); }, ['Code', 'Réduction|Reduction']],
  ['S9-promotion-audience', '/clients', async (p) => { const l = p.locator('a[href^="/clients/"]').first(); if (!(await l.count())) throw new Error('aucune promotion existante'); await l.click(); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1200); }, ['SMS|Message']],
  ['S10-liquidites', '/liquidites/2026', null, ['Liquidit']],
  ['S10-liquidite-creer', '/liquidites/2026', async (p) => { await btn(p, /Ajouter/).click(); await dlg(p).waitFor(); }, ['Montant']],
  ['S10-creances', '/creances/2026', null, ['Créance|Creance']],
  ['S10-dettes', '/dettes/2026', null, ['Dette']],
  ['S10-fonds', '/fonds', null, ['Fonds']],
  ['S11-immobilisations', '/immobilisations', null, ['Immobilisation']],
  ['S11-immobilisation-creer', '/immobilisations', async (p) => { await btn(p, /Ajouter/).click(); await dlg(p).waitFor(); }, ['Montant|Valeur|Designation']],
  ['S13-journal', '/comptabilite/journal', null, ['Journal']],
  ['S13-cloture', '/comptabilite/cloture', null, ['Cl[ôo]ture']],
  ['B5-analyses', '/intelligence', null, ['Intelligence|Prévision']],
  ['P2-conseiller-ia', '/advisor', null, ['Conseiller|Premium']],
];

(async () => {
  const { browser, page } = await open('tenant');
  for (const [id, url, act, expects, pub] of STEPS) {
    let status = 'prêt', note = '', http = null; const errs = [];
    const onErr = (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); };
    const onPageErr = (e) => errs.push('pageerror: ' + e.message.slice(0, 120));
    page.on('console', onErr); page.on('pageerror', onPageErr);
    try {
      if (pub) { const o = await open(null); const r = await go(o.page, url); http = r; const t = await bodyText(o.page); await o.page.screenshot({ path: `${OUT}/preuves/${id}.png` }); for (const e of expects) if (!new RegExp(e, 'i').test(t)) { status = 'incomplet'; note += `texte absent: ${e}; `; } await o.browser.close(); }
      else {
        http = await go(page, url);
        if (/signin/.test(page.url())) { status = 'en erreur'; note = 'redirigé vers signin'; }
        else {
          if (act) await act(page);
          const t = await bodyText(page);
          for (const e of expects) if (!new RegExp(e, 'i').test(t)) { status = 'incomplet'; note += `texte absent: ${e}; `; }
          if (/Application error|Internal Server Error|This page could not be found|Something went wrong|Une erreur est survenue/i.test(t)) { status = 'en erreur'; note += 'page d\'erreur; '; }
          if (/Pack Business ou Premium requis|Fonctionnalité Premium/.test(t)) { status = 'absent'; note += 'verrou de pack affiché; '; }
          await page.screenshot({ path: `${OUT}/preuves/${id}.png` });
        }
      }
    } catch (e) { status = /aucune promotion|waiting for|locator/i.test(e.message) ? 'absent' : 'en erreur'; note += e.message.split('\n')[0].slice(0, 140); try { await page.screenshot({ path: `${OUT}/preuves/${id}.png` }); } catch {} }
    page.off('console', onErr); page.off('pageerror', onPageErr);
    results.push({ id, url, http, status, note: note.trim(), console: errs.slice(0, 3) });
    console.log(id.padEnd(28), status.padEnd(10), http ?? '', note.slice(0, 90));
    if (page.isClosed()) break;
  }
  fs.writeFileSync(OUT + '/passe1.json', JSON.stringify(results, null, 1));
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
