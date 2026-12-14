const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto("file://" + path.join(__dirname, "sequence.html"));
  await p.screenshot({ path: path.join(__dirname, "..", "agent-sequence.png"), fullPage: true });
  await p.goto("file://" + path.join(__dirname, "_pdf.html"));
  await p.pdf({ path: path.join(__dirname, "..", "agent-connaissances.pdf"), format: "A4", printBackground: true });
  await b.close();
})();
