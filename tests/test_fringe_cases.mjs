// Fringe-case register (site only): structure, public wording, no feed leakage (run: node tests/test_fringe_cases.mjs)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  -', m); };
const d = JSON.parse(fs.readFileSync(path.join(root, 'data/review/fringe_cases.json'), 'utf8')).entries;
ok(d.length >= 10 && new Set(d.map((e) => e.id)).size === d.length, 'entries have unique ids (' + d.length + ')');
ok(d.every((e) => ['id', 'cls', 'title', 'match', 'why', 'sources', 'decision', 'reason', 'implementing_files', 'how_to_undo', 'round'].every((k) => e[k] != null)), 'every entry has all fields');
ok(d.every((e) => !/chant/i.test([e.title, e.why, e.decision, e.reason].join(' '))), "no 'chant' in the public text fields");
const page = fs.readFileSync(path.join(root, 'review/fringe-cases.html'), 'utf8');
ok(/noindex/.test(page) && !/chant/i.test(page), 'review page is noindex and has no chant wording');
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); ok(!/fringe/i.test(idx), 'not linked from index.html (unlisted)');
ok(d.every((e) => !/Psalm \d+:\d+[^"]{0,5}(Let|The|O )\b/.test(e.decision)), 'no scripture text quoted');
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
