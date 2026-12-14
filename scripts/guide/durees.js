// Durées (secondes) des fichiers vo0.mp3…voN.mp3 d'un dossier audio → JSON pour record.js (VO_FILE).
// Usage : node scripts/guide/durees.js <dossier-audio> <sortie.json>
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const dir = process.argv[2];
const files = fs.readdirSync(dir).filter(f => /^vo\d+\.mp3$/.test(f)).sort((a, b) => parseInt(a.slice(2)) - parseInt(b.slice(2)));
const d = files.map(f => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(dir, f)]).toString()));
fs.writeFileSync(process.argv[3], JSON.stringify(d));
console.log(d.map(x => x.toFixed(1)).join(' '), '= total', d.reduce((a, b) => a + b, 0).toFixed(1));
