import test from 'node:test';
import assert from 'node:assert/strict';
import { formatClockDuration, formatDuration } from '../utils/utils.js';

test('formatDuration omits seconds by default', () => {
  assert.equal(formatDuration(3_723_000), '1 ч 02 мин');
});

test('formatDuration optionally includes the seconds remainder', () => {
  assert.equal(formatDuration(3_723_000, true), '1 ч 02 мин 03 сек');
  assert.equal(formatDuration(59_000, true), '0 ч 00 мин 59 сек');
});

test('formatClockDuration formats elapsed time as HH:MM:SS', () => {
  assert.equal(formatClockDuration(3_723_000), '01:02:03');
  assert.equal(formatClockDuration(59_999), '00:00:59');
  assert.equal(formatClockDuration(90_000_000), '25:00:00');
});
