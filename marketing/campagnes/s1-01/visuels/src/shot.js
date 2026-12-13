const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2];
  const b = await chromium.launch();
  for (const a of ['paix','liberte','perte']) for (const [f,h] of [['45',1350],['916',1920]]) {
    const p = await b.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: 1 });
    await p.goto('file://' + dir + '/' + a + '-' + f + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: dir + '/../s1-01-' + a + '-' + (f==='45'?'4x5':'9x16') + '.jpg', type: 'jpeg', quality: 90 });
    await p.close();
  }
  await b.close();
})();
