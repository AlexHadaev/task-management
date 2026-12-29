import test from 'node:test';
import assert from 'node:assert/strict';
import { getPeriodRange } from '../utils/datePeriods.js';

test('week boundaries start on local Monday and end the following Monday', () => {
  const reference = new Date(2025, 2, 5, 12);
  const range = getPeriodRange('week', 0, reference);

  assert.equal(range.start.getDay(), 1);
  assert.equal(range.start.getDate(), 3);
  assert.equal(range.start.getHours(), 0);
  assert.equal(range.end.getDate(), 10);
  assert.equal(range.end.getHours(), 0);
});

test('month boundaries move across the year and use the exclusive next month', () => {
  const reference = new Date(2025, 11, 15, 12);
  const range = getPeriodRange('month', 1, reference);

  assert.equal(range.start.getFullYear(), 2026);
  assert.equal(range.start.getMonth(), 0);
  assert.equal(range.start.getDate(), 1);
  assert.equal(range.end.getMonth(), 1);
  assert.equal(range.end.getDate(), 1);
});