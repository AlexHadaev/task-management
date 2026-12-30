import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateReport, parseReportRange } from '../services/reporting.js';

const project = { id: 7, name: 'Проект А' };
const task = { id: 12, title: 'Задача', project };

test('отчёт учитывает только пересечение завершённой записи с границами периода', () => {
  const report = calculateReport([
    { id: 1, userId: 5, user: { id: 5, name: 'Пользователь А' }, startedAt: '2025-01-05T23:00:00.000Z', endedAt: '2025-01-06T02:00:00.000Z', task },
  ], '2025-01-06T00:00:00.000Z', '2025-01-06T01:00:00.000Z');

  assert.equal(report.totalMs, 60 * 60 * 1000);
  assert.equal(report.byProject[0].durationMs, report.totalMs);
  assert.deepEqual(report.byUser[0], { userId: 5, userName: 'Пользователь А', durationMs: report.totalMs });
  assert.equal(report.entries[0].userId, 5);
  assert.equal(report.byTask[0].taskId, 12);
});

test('отчёт включает только часть активного таймера внутри будущих границ периода', () => {
  const report = calculateReport([
    { id: 2, startedAt: '2025-02-01T23:00:00.000Z', endedAt: null, task },
  ], '2025-02-02T00:00:00.000Z', '2025-02-02T03:00:00.000Z', '2025-02-02T01:30:00.000Z');

  assert.equal(report.totalMs, 90 * 60 * 1000);
  assert.equal(report.entries[0].active, true);
});

test('записи за пределами периода не попадают в сумму', () => {
  const report = calculateReport([
    { id: 3, startedAt: '2025-01-01T00:00:00.000Z', endedAt: '2025-01-01T00:10:00.000Z', task },
  ], '2025-01-02T00:00:00.000Z', '2025-01-03T00:00:00.000Z');

  assert.equal(report.totalMs, 0);
  assert.equal(report.entries.length, 0);
});

test('границы отчёта должны быть корректными и не длиннее месяца', () => {
  assert.deepEqual(parseReportRange('2025-03-01T00:00:00Z', '2025-03-08T00:00:00Z'), {
    from: new Date('2025-03-01T00:00:00Z'),
    to: new Date('2025-03-08T00:00:00Z'),
  });
  assert.equal(parseReportRange('bad', '2025-03-08T00:00:00Z'), null);
  assert.equal(parseReportRange('2025-01-01T00:00:00Z', '2025-02-10T00:00:00Z'), null);
});