// After recording: put the files in voice/vi/ as 001.mp3, 002.mp3 ... (numbers from the script), then run: node tools/voice.mjs
// It writes voice/vi.json, the list the app reads. A practice uses the recordings once they cover 90% of its lines.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const L = process.argv[2] || 'vi', dir = new URL('../voice/', import.meta.url), lines = JSON.parse(readFileSync(new URL(`lines-${L}.json`, dir), 'utf8')), out = {}, miss = [];
for (const [id, x] of Object.entries(lines)) existsSync(new URL(`${L}/${id}.mp3`, dir)) ? out[x] = `${L}/${id}.mp3` : miss.push(id);
writeFileSync(new URL(`${L}.json`, dir), JSON.stringify(out, null, 1));
console.log(`${Object.keys(out).length} of ${Object.keys(lines).length} lines recorded.` + (miss.length ? ' Missing: ' + miss.slice(0, 40).join(', ') + (miss.length > 40 ? ' ...' : '') : ''));
