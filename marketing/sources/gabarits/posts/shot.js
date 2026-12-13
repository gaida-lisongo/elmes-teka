const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (const [src, out] of [['p1.html','post-1-presentation-page.png'],['p2.html','post-2-philosophie.png'],['p3.html','post-3-avantages.png']]) {
    await p.goto('file://' + process.argv[2] + '/' + src, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: process.argv[2] + '/' + out });
  }
  await b.close();
})();
