// Gospel captions are logged from the printed books (round 6). The public file must be complete per entry, every English wording must have a recorded clip,
// and the day-extras code must not take the caption from achrct.org's response any more.
import fs from 'node:fs';
const t = JSON.parse(fs.readFileSync('data/calendar/gospel_captions.json', 'utf8')).table;
let bad = 0; const fail = (m) => { console.log('FAIL', m); bad++; };
const keys = Object.keys(t);
if (keys.length < 400) fail('too few captions: ' + keys.length);
for (const [k, v] of Object.entries(t)) { if (!v.hy || !v.en || !v.src) fail('incomplete ' + k); if (/\?/.test(v.hy)) fail('damaged Armenian in ' + k); }
if (!t['Luke 21:12-19']) fail('Luke 21:12-19 (2026-11-30) missing');
const src = fs.readFileSync('day-extras.js', 'utf8');
if (!/withOurCaption\(d0, ref\)/.test(src)) fail('day-extras does not use our caption table');
const ai = '../08 - Liturgical Audio/audio/index.json';
if (fs.existsSync(ai)) { const by = JSON.parse(fs.readFileSync(ai, 'utf8')).by_text; for (const [k, v] of Object.entries(t)) if (!by[v.en]) fail('no clip for «' + v.en + '» (' + k + ')'); }
console.log(bad ? bad + ' failures' : 'gospel captions ok: ' + keys.length + ' entries');
process.exit(bad ? 1 : 0);
