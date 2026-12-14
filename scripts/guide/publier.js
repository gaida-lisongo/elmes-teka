// Image 1080x1350 (schéma des étapes) et GIF (extraits des écrans réels) d'une ressource.
// Usage : node scripts/guide/publier.js <dossier> [nom]
// <dossier>/spec.json : { kicker, title, slug, steps: [{icon, title, desc}], gif: [secondes...] }
// Les icônes viennent de src/icons (fichiers SVG du projet).
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const dir = path.resolve(process.argv[2]);
const name = process.argv[3] || path.basename(dir);
const spec = JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8'));
const ROOT = path.resolve(__dirname, '../..');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const n = spec.steps.length;
const gap = n > 6 ? 10 : 14, pad = n > 6 ? 14 : 20;
const rows = spec.steps.map((s, i) => `<div class="st"><div class="n">${i + 1}</div><div class="ic"><img src="file://${ROOT}/src/icons/${s.icon}.svg"></div><div class="tx"><b>${esc(s.title)}</b><span>${esc(s.desc)}</span></div></div>`).join('');
const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="file://${ROOT}/marketing/sources/gabarits/posts/base.css"><style>
.st{display:flex;align-items:center;gap:22px;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.14);border-radius:22px;padding:${pad}px 26px}
.n{width:52px;height:52px;border-radius:50%;background:#22C55E;color:#102B50;font-weight:800;font-size:30px;display:flex;align-items:center;justify-content:center;flex:none}
.ic{width:60px;height:60px;border-radius:14px;background:#124A99;display:flex;align-items:center;justify-content:center;flex:none}
.ic img{width:34px;height:34px;filter:brightness(0) invert(1)}
.tx b{display:block;font-size:34px;font-weight:700}.tx span{display:block;font-size:25px;color:#DCE6F5;margin-top:4px;font-weight:500}
</style></head><body><div class="p" style="background:radial-gradient(circle at 20% 0%,#1B4A8C 0%,#102B50 55%,#0B1E39 100%)">
<img class="logo" src="file://${ROOT}/marketing/sources/gabarits/posts/logo.svg">
<div style="position:absolute;left:64px;right:64px;top:150px;display:flex;flex-direction:column;gap:18px"><p class="kick">${esc(spec.kicker)}</p><h1 style="font-size:${spec.title.length > 48 ? 60 : 68}px">${esc(spec.title)}</h1><div class="bar"></div></div>
<div style="position:absolute;left:64px;right:64px;top:${n > 6 ? 410 : 440}px;display:flex;flex-direction:column;gap:${gap}px">${rows}</div>
<div style="position:absolute;left:64px;right:64px;bottom:44px"><p style="margin:0;font-size:28px;font-weight:700">elmes-teka.vercel.app/guide/${spec.slug}</p></div>
</div></body></html>`;
fs.mkdirSync(path.join(dir, '_source'), { recursive: true });
fs.writeFileSync(path.join(dir, '_source/image.html'), html);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.goto('file://' + path.join(dir, '_source/image.html'), { waitUntil: 'load' }).catch(() => {});
  await p.evaluate(() => document.fonts.ready).catch(() => {});
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(dir, name + '.png') });
  await b.close();
  const mp4 = path.join(dir, name + '.mp4');
  if (spec.gif && fs.existsSync(mp4)) {
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gif-'));
    const list = [];
    spec.gif.forEach((t, i) => { const f = path.join(tmp, `c${i}.mp4`); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-t', '1.8', '-i', mp4, '-an', '-vf', 'fps=8,scale=800:-1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', f]); list.push(`file '${f}'`); });
    fs.writeFileSync(path.join(tmp, 'l.txt'), list.join('\n'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'l.txt'), '-c', 'copy', path.join(tmp, 'all.mp4')]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, 'all.mp4'), '-vf', 'fps=8,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', path.join(dir, name + '.gif')]);
  }
  console.log('publié', name, fs.existsSync(path.join(dir, name + '.gif')) ? '(image + gif)' : '(image)');
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
