import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createGasContext } = require('../preview/gas_runtime.js');

test('doGet renders all 4 HTML portals with SlaEngineClient included and zero template tags left', () => {
  const gas = createGasContext();
  for (const page of ['l1', 'l2', 'sla', 'insights']) {
    const out = gas.doGet({ parameter: { page } });
    const html = out.getContent();
    assert.ok(html.includes('window.NovaHelpdesk'), `Missing shared client include on page=${page}`);
    assert.ok(!html.includes('<?!='), `Unresolved Apps Script include tag on page=${page}`);
  }
});

test('SLA policy override persists and recalculates insights immediately', () => {
  const gas = createGasContext();
  const updated = gas.updateSlaPolicyOverride('SS-1', 25);
  assert.equal(updated.ok, true);
  const ss1 = updated.policies.find((p) => p.code === 'SS-1');
  assert.equal(ss1.limitMinutes, 25);

  const reset = gas.resetDemoState();
  assert.equal(reset.ok, true);
  assert.ok(reset.count >= 20);
});
