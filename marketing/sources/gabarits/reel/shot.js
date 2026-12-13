const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  for (const n of ['s0','s1','s2','s3','s4','s5','s6']) {
    await p.goto('file://' + process.argv[2] + '/' + n + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: process.argv[2] + '/' + n + '.png', omitBackground: true });
  }
  await b.close();
})();
