// Round 3 (2026-11-29): Holy Week by the book (Awag Shabat' 1895), leak fixes, gap fills, plain references (run: node tests/test_round3_chants.mjs)
import fs from 'fs'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => { const p = decodeURIComponent(String(u).replace('file://', '')); const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString() }; };
const { createCalendar } = await import(pathToFileURL(path.join(root, 'engine', 'calendar.mjs')).href);
const cal = await createCalendar({ baseUrl: pathToFileURL(path.join(root, 'engine') + '/').href, dataUrl: pathToFileURL(path.join(root, 'data', 'calendar') + '/').href });
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  -', m); };
const day = async (iso) => cal.resolveDay(iso);
const items = (r, s) => ((r.chantsRules || {}).items || []).filter((x) => x.slot === s);
// Holy Week 2027 (Easter 2027-03-28)
const mon = await day('2027-03-22'), tue = await day('2027-03-23'), wed = await day('2027-03-24'), thu = await day('2027-03-25'), fri = await day('2027-03-26'), sat = await day('2027-03-27'), palm = await day('2027-03-21'), laz = await day('2027-03-20');
for (const [n, r, a, b] of [['Mon', mon, 'Ps 36:30', 'Ps 36:1'], ['Tue', tue, 'Ps 118:65', 'Ps 118:68'], ['Wed', wed, 'Ps 12:4', 'Ps 12:1'], ['Thu', thu, 'Ps 25:6', 'Ps 25:8'], ['Fri', fri, 'Ps 68:22', 'Ps 68:23']]) {
  const m = items(r, 'mesedi')[0];
  ok(m && m.source === 'awag_shabat_1895' && m.verses.length === 2 && m.verses[0].ref_arm === a && m.verses[1].ref_arm === b && m.verses[0].label === 'Response' && m.verses[1].label === 'Verse' && !m.full_psalm, 'Holy ' + n + ': book Meseti ' + a + ' + ' + b + ' (Response + Verse, no full psalm)');
}
ok(items(mon, 'mesedi')[0].precedes === 'first_reading' && items(fri, 'mesedi')[0].precedes === 'second_reading', 'Meseti before the first reading (Mon) / before the Jeremiah reading, the second reading (Fri)');
ok((palm.chantsRules.suppress || []).includes('mesedi') && (laz.chantsRules.suppress || []).includes('mesedi') && (thu.chantsRules.suppress || []).includes('psalm'), 'no Meseti on Palm Sunday / Lazarus Saturday, no Thursday evening psalm');
ok(items(palm, 'alleluia')[0].verses[0].ref_arm === 'Ps 117:27' && items(sat, 'alleluia')[0].verses[0].ref_arm === 'Ps 67:2', 'Palm Sunday Jashoo alleluia Ps 117:27; Holy Saturday alleluia Ps 67:2');
// leak fixes in the layer: rubric segments never become the chant
const layer = JSON.parse(fs.readFileSync(path.join(root, 'data/calendar/chants_layer.json'), 'utf8'));
for (const k of ['CH-7e7cecf5e0', 'CH-8fafc90ad2']) ok(layer.chants[k].segments[0].rubric === true, k + ': the rubric word segment is flagged');
const chosen = async (iso, kind) => (((await day(iso)).chantLayout.groups || []).flatMap((g) => g.items).filter((x) => x.type === 'chant' && x.chant.kind === kind).map((x) => x.chant));
const j16 = (await chosen('2026-06-16', 'psalm'))[0], s8 = (await chosen('2026-09-08', 'psalm'))[0], m7 = (await chosen('2026-03-07', 'psalm'))[0];
ok(j16 && j16.chosen && /^Ps 20:2/.test(j16.chosen.armenian_ref), '2026-06-16 psalm is Ps 20:2 (not the Zhamagirk index list)');
ok(s8 && s8.chosen && /^Ps 67:12/.test(s8.chosen.armenian_ref) && s8.also.length === 1 && /^Ps 67:2/.test(s8.also[0].armenian_ref), '2026-09-08 psalm is Ps 67:12 (kc) + Ps 67:2 (pokh)');
ok(m7 && m7.chosen && /^Ps 131:9/.test(m7.chosen.armenian_ref), '2026-03-07 psalm is Ps 131:9');
// Aquiphesimeus (record supplement)
const aq = await chosen('2026-11-03', 'psalm'); ok(aq.length === 1 && /^Ps 131:9/.test(aq[0].chosen.armenian_ref), '2026-11-03 Aquiphesimeus carries Ps 131:9 (machine-proposed link, flagged)');
// plain references
import { refDisplay } from '../engine/chants-day.mjs';
ok(refDisplay('Ps 64:3; «եւ այլն» = continue Ps 64', 'Psalm 65:2 (psalm continues)') === 'Psalm 64:3 [65:2]', 'refDisplay drops working notes');
ok(refDisplay('Ps 6:2 or Ps 37:2 (identical wording)', 'Psalm 6:1 or Ps 38:1') === 'Psalm 6:2 [6:1]', "refDisplay drops 'or' alternatives");
const rules = JSON.parse(fs.readFileSync(path.join(root, 'data/calendar/chants_rules.json'), 'utf8')); const txt = JSON.stringify(rules);
ok(!/«եւ այլն»|psalm continues/.test(txt.replace(/"ref_note":"[^"]*"/g, '')), 'chants_rules.json carries no working notes in reference fields (they are in ref_note)');
const g = JSON.parse(fs.readFileSync(path.join(root, 'data/calendar/generic_chants.json'), 'utf8')).families['alleluia/martyrs'].modes;
ok(g['ԴՁ'] && /^Արդարքն որպէս զարմաւենիս/.test(g['ԴՁ'][0].text) && !/Արդարքն/.test(g['ԳԿ'][0].text), 'generic martyrs table has the ԴՁ entry (Echmiadzin Zhamagirk p.362)');
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
