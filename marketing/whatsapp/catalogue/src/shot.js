const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const ev of (process.argv.slice(2).length ? process.argv.slice(2) : ['s1-01'])) for (const k of ['gold','argent','bronze']) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
    await p.goto('file://' + __dirname + '/' + (ev === 's1-01' ? '' : ev + '-') + 'place-' + k + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: __dirname + '/../' + ev + '-place-' + k + '.jpg', type: 'jpeg', quality: 90 });
    await p.close();
  }
  await b.close();
})();
