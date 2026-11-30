// Listen: the Psalm / Meseti / Alleluia play before the reading they precede, then 1.2 s, then 'A reading from ...' (owner rule, round 1). Pure queue builder + the id-only map. (node tests/test_listen_chants.mjs)
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
import { chantAssignments, readingQueue, introSteps, readingPlan, GAP_CHANT_MS, GAP_AFTER_CHANTS_MS, GAP_PASSAGE_MS, GAP_TEXTS_MS } from '../listen.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  -', m); };
const R = (cit, kind, cls = 'jashoo') => ({ citationEn: cit, kind, service: { class: cls } });
// assignment
const rs = [R('Isaiah 1:1-5', 'prophet'), R('Romans 1:1-7', 'epistle'), R('Luke 13:1-9', 'gospel')];
const items = [{ slot: 'alleluia', precedes: 'gospel', ids: ['A3'] }, { slot: 'mesedi', precedes: 'second_reading', ids: ['M1', 'M2'] }, { slot: 'psalm', precedes: 'first_reading', ids: ['P1'] }];
const m = chantAssignments(rs, items);
ok(m.get(0)[0].slot === 'psalm' && m.get(1)[0].slot === 'mesedi' && m.get(2)[0].slot === 'alleluia', 'Psalm before the first reading, Meseti before the second, Alleluia before the Gospel');
const m2 = chantAssignments([R('Mark 10:46-11:11', 'gospel', 'other'), R('Matthew 20:29-21:17', 'gospel')], [{ slot: 'alleluia', precedes: 'gospel', precedes_ref: 'Mark 10:46-11:11', ids: ['X'] }, { slot: 'alleluia', precedes: 'gospel', precedes_ref: 'Matthew 20:29-21:17', ids: ['Y'] }]);
ok(m2.get(0)[0].ids[0] === 'X' && m2.get(1)[0].ids[0] === 'Y', 'precedes_ref puts each Palm Sunday alleluia before its own Gospel (also in another service group)');
// queue order and pauses
const index = { clips: { P1: {}, M1: {}, M2: {}, A3: {}, I1: {} }, by_text: { 'A reading from the book of Isaiah.': 'I1' } };
const plan = readingPlan(index, [{ kind: 'esv', audioUrl: 'https://audio.esv.org/x.mp3', introduction: 'A reading from the book of Isaiah.', introductionCaption: null }]);
const q = readingQueue(index, plan, ['P1', 'M1', 'M2', 'A3']);
const seq = q.map((o) => o.op === 'gap' ? 'g' + o.ms : o.op === 'clip' ? o.clip : 'passage').join(' ');
ok(seq === `P1 g${GAP_CHANT_MS} M1 g${GAP_CHANT_MS} M2 g${GAP_CHANT_MS} A3 g${GAP_AFTER_CHANTS_MS} I1 g${GAP_PASSAGE_MS} passage`, 'queue: chants, 1.2 s, introduction, 1.2 s, passage: ' + seq);
ok(GAP_AFTER_CHANTS_MS === 1200 && GAP_PASSAGE_MS === 1200, 'pause values are 1.2 s');
ok(readingQueue(index, plan, []).map((o) => o.op).join() === 'clip,gap,passage', 'no Psalm/Meseti/Alleluia: unchanged introduction, 1.2 s, passage');
ok(readingQueue(index, plan, ['NOPE']).every((o) => o.clip !== 'NOPE'), 'an id missing from the audio index is skipped, never spoken by a browser voice');
// Kings / Samuel introductions use the recorded Kingdoms names
const ai = JSON.parse(fs.readFileSync(path.resolve(root, '../08 - Liturgical Audio/audio/index.json'), 'utf8'));
for (const [site, rec] of [['First Kings', 'Third Kingdoms'], ['Second Kings', 'Fourth Kingdoms'], ['First Samuel', 'First Kingdoms'], ['Second Samuel', 'Second Kingdoms']]) {
  const st = introSteps(ai, 'A reading from the book of ' + site + '.', null); ok(st.length === 1 && st[0].clip === ai.by_text['A reading from the book of ' + rec + '.'] && !!st[0].clip, site + ' -> recorded clip of ' + rec);
}
// id-only map: no English text, every id in the index
const dir = path.join(root, 'data/calendar/chant_audio'); let n = 0, bad = 0, txt = 0;
for (const f of fs.readdirSync(dir)) { const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); for (const items of Object.values(d.days)) for (const it of items) for (const id of it.ids) { n++; if (!/^AU-[0-9a-f]{12}$/.test(id) || !ai.clips[id]) bad++; } if (/[a-z]{4,} [a-z]{3,} [a-z]{3,}/.test(JSON.stringify(d.days).replace(/precedes_ref":"[^"]*"/g, ''))) txt++; }
ok(n > 10000 && bad === 0 && txt === 0, 'chant_audio map: ' + n + ' ids, all in the audio index, no text');
// real days
globalThis.fetch = async (u) => { const p = decodeURIComponent(String(u).replace('file://', '')); const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString() }; };
const { createCalendar } = await import(pathToFileURL(path.join(root, 'engine', 'calendar.mjs')).href);
const cal = await createCalendar({ baseUrl: pathToFileURL(path.join(root, 'engine') + '/').href, dataUrl: pathToFileURL(path.join(root, 'data', 'calendar') + '/').href });
const dayItems = (iso) => JSON.parse(fs.readFileSync(path.join(dir, iso.slice(0, 4) + '.json'), 'utf8')).days[iso] || [];
const sun = await cal.resolveDay('2026-11-29'), a = chantAssignments(sun.readings, dayItems('2026-11-29'));
ok(a.size >= 2 && [...a.values()].flat().some((it) => it.slot === 'mesedi' && it.ids.length > 5), '2026-11-29: Psalm, Meseti with its full-psalm clips, Alleluia are all assigned to readings');
const placed = [...a.values()].flat().length; ok(placed === dayItems('2026-11-29').length, 'every item of the day is placed on a reading');
console.log(fails ? 'FAILED ' + fails : 'ALL OK'); process.exit(fails ? 1 : 0);
