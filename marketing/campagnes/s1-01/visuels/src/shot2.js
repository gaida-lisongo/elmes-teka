const { chromium } = require('playwright');
(async () => {
  const dir = process.argv[2]; const jobs = require(dir + '/jobs.json');
  const b = await chromium.launch();
  for (const j of jobs) {
    const p = await b.newPage({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: 1 });
    await p.goto('file://' + dir + '/' + j.html, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    if (j.transparent) await p.addStyleTag({ content: 'html,body{background:transparent!important}' });
    await p.screenshot({ path: dir + '/' + j.out, type: j.out.endsWith('.png') ? 'png' : 'jpeg', ...(j.out.endsWith('.png') ? {} : { quality: 90 }), omitBackground: !!j.transparent });
    await p.close();
  }
  await b.close();
})();
