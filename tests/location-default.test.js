import test from 'node:test';
import assert from 'node:assert/strict';
import { applyLocationDefaultOff, LOCATION_DEFAULT_OFF_KEY } from '../src/lib/locationDefault.js';

const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('location tagging is switched off once for settings saved with the old default', () => {
  const storage = memStorage();
  const out = applyLocationDefaultOff({ locationTagging: true, rewind: 30 }, storage);
  assert.equal(out.locationTagging, false);
  assert.equal(out.rewind, 30);
  assert.equal(storage.getItem(LOCATION_DEFAULT_OFF_KEY), '1');
});

test('a person who turns location back on keeps it on', () => {
  const storage = memStorage();
  applyLocationDefaultOff({ locationTagging: true }, storage);
  const out = applyLocationDefaultOff({ locationTagging: true }, storage);
  assert.equal(out.locationTagging, true);
});

test('the shipped default is off', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/hooks/useSettings.js', import.meta.url), 'utf8');
  assert.match(src, /locationTagging: false,/);
  assert.doesNotMatch(src, /locationTagging: true,/);
});
