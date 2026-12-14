const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const k of ['gold','argent','bronze']) {
    const p = await b.newPage({ viewport: { width: 1080, height: 1080 } });
    await p.goto('file://' + __dirname + '/place-' + k + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: __dirname + '/../s1-01-place-' + k + '.jpg', type: 'jpeg', quality: 90 });
    await p.close();
  }
  await b.close();
})();
