// node tests/test_f10_category.mjs  F10 round 5: the derived category of a commemoration (engine/category.mjs, data/calendar/category_words.json) and the Friday-cycle decision record.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { categoryOf, setCategoryWords } from '../engine/category.mjs';
const root = new URL('../', import.meta.url);
setCategoryWords(JSON.parse(fs.readFileSync(new URL('data/calendar/category_words.json', root))));
const ptr = JSON.parse(fs.readFileSync(new URL('data/calendar/harts_pointers.json', root)));
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
ok('the hymn the Tonatsoyts names gives the category (high confidence)', () => { const c = categoryOf(['Սրբոցն Ստեփաննոսի'], [{ type: 'Օրհնութիւն', incipit: "Մարտիրոսաց 'ի ձայնէն" }]); assert.equal(c.primary, 'martyr'); assert.ok(c.confidence >= 0.9); });
ok('the words of the name give it when no hymn does (medium confidence); no evidence gives none', () => { assert.equal(categoryOf(['Սրբոյն Գրիգորի եպիսկոպոսի'], []).primary, 'hierarch'); assert.equal(categoryOf(['Պահք'], []).primary, ''); });
ok('priority: a soldier-martyr is a soldier, a martyr bishop a martyr', () => { assert.equal(categoryOf(['Սրբոյն Թէոդորոսի զօրավարին եւ վկային'], []).primary, 'soldier'); assert.equal(categoryOf(['Սրբոյն Սարգսի եպիսկոպոսի եւ վկայի'], []).primary, 'martyr'); });
ok('Friday cycle: the order is the book order (the owner question is decided, evidence and confidence recorded)', () => { assert.equal(ptr.friday.swap_BK_DK, false); assert.ok(ptr.friday.decision && /Վերջ ձայն/.test(ptr.friday.decision.evidence) && ptr.friday.decision.disagrees_with.length === 6); });
ok('the own-day Harts «Զինուորութիւնք» has its hymn id from the scan p460', () => { assert.equal(ptr.martyrs.own.find((e) => e.mode === 'ԳԿ').hymnId, 'SH02867ef58a'); });
console.log(`${n} F10 category tests passed`);
