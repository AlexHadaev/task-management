import test from 'node:test';
import assert from 'node:assert/strict';
import { filterReportByProject, getDailyBreakdown } from '../utils/analytics.js';

test('daily breakdown splits sessions that cross midnight', () => {
  const dayStart = new Date(2025, 2, 3);
  const nextDay = new Date(2025, 2, 4);
  const rangeEnd = new Date(2025, 2, 5);
  const report = {
    from: dayStart.toISOString(),
    to: rangeEnd.toISOString(),
    entries: [{
      startedAt: new Date(2025, 2, 3, 23, 30).toISOString(),
      endedAt: new Date(2025, 2, 4, 0, 30).toISOString(),
    }],
  };

  const result = getDailyBreakdown(report);

  assert.equal(result.length, 2);
  assert.equal(result[0].durationMs, 30 * 60 * 1000);
  assert.equal(result[1].durationMs, 30 * 60 * 1000);
});

test('daily breakdown clips entries to the selected report range', () => {
  const rangeStart = new Date(2025, 2, 3, 9);
  const rangeEnd = new Date(2025, 2, 3, 10);
  const report = {
    from: rangeStart.toISOString(),
    to: rangeEnd.toISOString(),
    entries: [{
      startedAt: new Date(2025, 2, 3, 8).toISOString(),
      endedAt: new Date(2025, 2, 3, 11).toISOString(),
    }],
  };

  const result = getDailyBreakdown(report);

  assert.equal(result.length, 1);
  assert.equal(result[0].durationMs, 60 * 60 * 1000);
});

test('project filter recalculates totals and limits task and session details', () => {
  const report = {
    totalMs: 180000,
    byProject: [
      { projectId: 1, durationMs: 60000 },
      { projectId: 2, durationMs: 120000 },
    ],
    byTask: [
      { taskId: 11, projectId: 1 },
      { taskId: 22, projectId: 2 },
    ],
    entries: [
      { entryId: 101, projectId: 1, userId: 4, userName: 'Алиса', durationMs: 60000 },
      { entryId: 202, projectId: 2, userId: 5, userName: 'Борис', durationMs: 120000 },
    ],
  };

  const result = filterReportByProject(report, 2);

  assert.equal(result.totalMs, 120000);
  assert.deepEqual(result.byProject.map((project) => project.projectId), [2]);
  assert.deepEqual(result.byTask.map((task) => task.taskId), [22]);
  assert.deepEqual(result.entries.map((entry) => entry.entryId), [202]);
  assert.deepEqual(result.byUser, [{ userId: 5, userName: 'Борис', durationMs: 120000 }]);
});
