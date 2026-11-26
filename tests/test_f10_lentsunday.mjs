// R-LENT-SUNDAY (Hador 1 record 50): where a Lenten Sunday's Orhnutyun comes from a canon,
// Jashoo = its first hymn and Hampartsi = its last. Checks every firing, 2026-2030.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
let fired = 0;
for (let y = 2026; y <= 2030; y++) for (let m = 1; m <= 4; m++) for (let d = 1; d <= 31; d++) {
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  let r; try { r = cal.resolveDay(iso); } catch { continue; }
  if (!r || r.weekday !== 'Sun') continue;
  const P = (n) => r.canon.parts.find((x) => x.part === n);
  const j = P('jashoo');
  if (!j?.hymns?.[0]?.basis?.includes('R-LENT-SUNDAY')) continue;
  fired++;
  const o = P('orhnutyun'), h = P('hampartsi');
  assert.equal(j.hymns[0].hymnId, o.hymns[0].hymnId, iso + ' jashoo');
  // round 12: where the directories' consensus names the Hampartsi (R-SITUATION-CONSENSUS) it wins over the Hador 1 record 50 pairing
  if (/R-LENT-SUNDAY/.test(h.hymns[0].basis || '') && !/R-SITUATION/.test(o.hymns[0].basis || '')) assert.equal(h.hymns[0].hymnId, o.hymns[o.hymns.length - 1].hymnId, iso + ' hampartsi');
}
assert.ok(fired > 0, 'rule never fired');
console.log('ok R-LENT-SUNDAY fired on', fired, 'Sundays');
