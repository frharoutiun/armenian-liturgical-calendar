// round 24 R-SET-FOLLOWS-CANON («իւր սարօքն»): fires on 2027-12-11, 2029-12-06, 2030-12-07; kill switch restores
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const fired = async (flag) => { if (flag) globalThis.__F10_SETCANON_OFF = true; const cal = await createCalendar();
  const r = ['2027-12-11', '2029-12-06', '2030-12-07'].filter((d) => JSON.stringify(cal.resolveDay(d)).includes('R-SET-FOLLOWS-CANON')); globalThis.__F10_SETCANON_OFF = false; return r; };
assert.ok((await fired(false)).length >= 1, 'rule fires');
assert.equal((await fired(true)).length, 0, 'kill switch');
console.log('setcanon tests ok');
