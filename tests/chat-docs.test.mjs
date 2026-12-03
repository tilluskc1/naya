import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/* F33: "Which new joiners still owe documents?" is answered from the records, in the seeded thread and live */
const load = (areas = []) => {
  const ctx = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(new URL('../app/data.js', import.meta.url), 'utf8'), ctx);
  for (const a of areas) vm.runInContext(readFileSync(new URL('../app/modules/' + a + '.data.js', import.meta.url), 'utf8'), ctx);
  return ctx.window.NayaData;
};
const Q = 'Which new joiners still owe documents?';
const owed = (D, id) => (D.docs ? D.docs.ofPerson(id) : D.documentsOf(D.person[id])).filter((d) => !['Signed', 'Verified'].includes(d.status));

test('the seeded answer names exactly the joiners whose records are incomplete', () => {
  const D = load(), seed = D.chat.threads.find((t) => t.id === 't3').msgs[1];
  assert.equal(seed.intent, 'docs');
  for (const p of D.people.filter((x) => (x.tags || []).includes('new'))) {
    const o = owed(D, p.id);
    if (o.length) for (const d of o) assert.match(seed.text, new RegExp(p.name + ': [^\\n]*' + d.title.replace(/[()]/g, '.')), p.name + ' owes ' + d.title);
    else assert.match(seed.text, new RegExp(p.name + '[^\\n]* every document'), p.name + ' is complete');
  }
  assert.doesNotMatch(seed.text, /Kavya Menon (is|are) complete|and Kavya Menon are complete/);
});

test('live, with the documents area loaded, it adds the open requests', () => {
  const D = load(['documents']), a = D.chat.reply(Q);
  assert.equal(a.intent, 'docs');
  assert.match(a.text, /Kavya Menon: Bank proof needs a check \(asked for on Wed 18 Nov, due Tue 24 Nov\)/);
  assert.match(a.text, /Harsh Iyer: Form 124 \(earlier 12BB\) not submitted .*overdue/);
  assert.match(a.text, /Ishita Rao has every document in/);
  assert.equal(D.chat.match('Show Kavya’s payslip').intent, 'payslip');
});
