const test = require('node:test');
const assert = require('node:assert/strict');
const { Timer } = require('../out/timer');

test('pauses preserve fractions and exclude idle time', () => {
  let now = 0;
  const t = new Timer(() => now);
  t.toggle();
  now = 3599900;
  t.toggle();
  now += 9000;
  assert.equal(t.display, '00:59:59');
  t.toggle();
  now += 100;
  assert.equal(t.display, '01:00:00');
  t.reset();
  assert.equal(t.running, false);
  assert.equal(t.display, '00:00:00');
});
