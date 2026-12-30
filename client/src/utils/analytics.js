export function getDailyBreakdown(report) {
  if (!report?.from || !report?.to) return [];

  const rangeStart = new Date(report.from);
  const rangeEnd = new Date(report.to);
  if (!Number.isFinite(rangeStart.getTime()) || !Number.isFinite(rangeEnd.getTime()) || rangeEnd <= rangeStart) {
    return [];
  }

  const rangeStartMs = rangeStart.getTime();
  const rangeEndMs = rangeEnd.getTime();
  const daily = [];
  let dayStart = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());

  while (dayStart < rangeEnd) {
    const nextDay = new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1);
    const dayStartMs = dayStart.getTime();
    const dayEndMs = nextDay.getTime();
    const durationMs = (report.entries || []).reduce((total, entry) => {
      const entryStart = new Date(entry.startedAt).getTime();
      if (!Number.isFinite(entryStart)) return total;
      const clippedEntryStart = Math.max(entryStart, rangeStartMs);
      const entryEnd = entry.endedAt
        ? new Date(entry.endedAt).getTime()
        : clippedEntryStart + (Number(entry.durationMs) || 0);
      if (!Number.isFinite(entryEnd)) return total;

      return total + Math.max(0, Math.min(entryEnd, dayEndMs, rangeEndMs)
        - Math.max(entryStart, dayStartMs, rangeStartMs));
    }, 0);

    daily.push({ date: dayStart, durationMs });
    dayStart = nextDay;
  }

  return daily;
}

export function filterReportByProject(report, projectId) {
  if (!report || !projectId) return report;

  const projectIdNumber = Number(projectId);
  const byProject = report.byProject.filter((project) => Number(project.projectId) === projectIdNumber);
  const users = new Map();
  const entries = report.entries.filter((entry) => Number(entry.projectId) === projectIdNumber);
  entries.forEach((entry) => {
    const userId = entry.userId ?? null;
    const user = users.get(userId) ?? {
      userId,
      userName: entry.userName || (userId === null ? 'Без пользователя' : `Пользователь ${userId}`),
      durationMs: 0,
    };
    user.durationMs += Number(entry.durationMs) || 0;
    users.set(userId, user);
  });
  return {
    ...report,
    totalMs: byProject.reduce((total, project) => total + project.durationMs, 0),
    byProject,
    byUser: [...users.values()].sort((a, b) => b.durationMs - a.durationMs),
    byTask: report.byTask.filter((task) => Number(task.projectId) === projectIdNumber),
    entries,
  };
}
