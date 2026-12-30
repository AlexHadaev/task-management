export function calculateReport(entries, from, to, now = new Date()) {
  const fromMs = new Date(from).getTime();
  const toMs = new Date(to).getTime();
  const nowMs = new Date(now).getTime();
  const projects = new Map();
  const tasks = new Map();
  const users = new Map();
  const reportEntries = [];
  let totalMs = 0;

  for (const entry of entries) {
    const startedAt = new Date(entry.startedAt).getTime();
    const effectiveEnd = entry.endedAt ? new Date(entry.endedAt).getTime() : nowMs;
    const durationMs = Math.max(0, Math.min(effectiveEnd, toMs) - Math.max(startedAt, fromMs));
    if (durationMs === 0) continue;

    const task = entry.task;
    const project = task.project;
    totalMs += durationMs;

    const projectTotal = projects.get(project.id) ?? { projectId: project.id, projectName: project.name, durationMs: 0 };
    projectTotal.durationMs += durationMs;
    projects.set(project.id, projectTotal);

    const taskTotal = tasks.get(task.id) ?? {
      taskId: task.id,
      taskTitle: task.title,
      projectId: project.id,
      projectName: project.name,
      durationMs: 0,
    };
    taskTotal.durationMs += durationMs;
    tasks.set(task.id, taskTotal);
    const userId = entry.userId ?? entry.user?.id ?? null;
    const userName = entry.user?.name || (userId === null ? 'Без пользователя' : `Пользователь ${userId}`);
    const userTotal = users.get(userId) ?? { userId, userName, durationMs: 0 };
    userTotal.durationMs += durationMs;
    users.set(userId, userTotal);
    reportEntries.push({
      entryId: entry.id,
      userId,
      userName,
      taskId: task.id,
      taskTitle: task.title,
      projectId: project.id,
      projectName: project.name,
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
      active: !entry.endedAt,
      durationMs,
    });
  }

  return {
    from: new Date(from).toISOString(),
    to: new Date(to).toISOString(),
    totalMs,
    byProject: [...projects.values()].sort((a, b) => b.durationMs - a.durationMs),
    byUser: [...users.values()].sort((a, b) => b.durationMs - a.durationMs),
    byTask: [...tasks.values()].sort((a, b) => b.durationMs - a.durationMs),
    entries: reportEntries.sort((a, b) => new Date(a.startedAt) - new Date(b.startedAt)),
  };
}

export function parseReportRange(fromValue, toValue) {
  const fromMs = Date.parse(fromValue);
  const toMs = Date.parse(toValue);
  const maxRangeMs = 32 * 24 * 60 * 60 * 1000;

  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs || toMs - fromMs > maxRangeMs) {
    return null;
  }

  return { from: new Date(fromMs), to: new Date(toMs) };
}