import test from 'node:test';
import assert from 'node:assert/strict';
import { saveLocalState, loadLocalState, clearLocalState } from '../public/engines/local-state.js';

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
}

test('local state is saved and restored as JSON without changing values', () => {
  const storage = memoryStorage();
  const state = { quickIncome: '5200', startupReduction: true, incomes: [{ amount: '1000' }] };
  assert.equal(saveLocalState(storage, 'dinar', state), true);
  assert.deepEqual(loadLocalState(storage, 'dinar'), state);
});

test('missing or malformed local state returns null', () => {
  assert.equal(loadLocalState(memoryStorage(), 'missing'), null);
  assert.equal(loadLocalState(memoryStorage({ dinar: '{broken' }), 'dinar'), null);
  assert.equal(loadLocalState(memoryStorage({ dinar: '[]' }), 'dinar'), null);
});

test('local state can be cleared', () => {
  const storage = memoryStorage({ dinar: '{"a":1}' });
  assert.equal(clearLocalState(storage, 'dinar'), true);
  assert.equal(loadLocalState(storage, 'dinar'), null);
});

test('storage errors do not break the calculator', () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('blocked'); } };
  assert.equal(saveLocalState(broken, 'dinar', {}), false);
  assert.equal(loadLocalState(broken, 'dinar'), null);
  assert.equal(clearLocalState(broken, 'dinar'), false);
});
