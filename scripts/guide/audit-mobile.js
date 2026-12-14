// Audit UI : captures mobile (390x844) du gestionnaire, lecture seule.
const path = require('path');
const { open, BASE } = require('./lib');
const OUT = path.resolve(__dirname, '../../marketing/ressources/tenant/audit-ui/mobile');
const PAGES = [['dashboard', '/dashboard'], ['stores', '/stores'], ['products', '/products'], ['clients', '/clients'], ['annees', '/annees'], ['liquidites', '/liquidites/2026'], ['journal', '/comptabilite/journal']];
(async () => {
  const { browser, page } = await open('tenant', { width: 390, height: 844 });
  for (const [id, url] of PAGES) {
    await page.goto(BASE + url, { waitUntil: 'networkidle' }); await page.waitForTimeout(900);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const small = await page.evaluate(() => [...document.querySelectorAll('button,a')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 32 || r.width < 32); }).length);
    await page.screenshot({ path: `${OUT}/${id}.png` });
    console.log(id.padEnd(12), 'débordement horizontal px:', overflow, '| cibles tactiles < 32px:', small);
  }
  await browser.close();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
