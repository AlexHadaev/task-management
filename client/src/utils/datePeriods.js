function startOfWeek(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

export function getPeriodRange(type, offset = 0, reference = new Date()) {
  let start;
  let end;

  if (type === 'month') {
    start = new Date(reference.getFullYear(), reference.getMonth() + offset, 1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  } else {
    const shifted = new Date(reference);
    shifted.setDate(shifted.getDate() + offset * 7);
    start = startOfWeek(shifted);
    end = new Date(start);
    end.setDate(end.getDate() + 7);
  }

  return { start, end, from: start.toISOString(), to: end.toISOString() };
}

export function formatPeriod(type, range) {
  const formatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  const finalDay = new Date(range.end.getTime() - 1);
  if (type === 'month') {
    return new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' }).format(range.start);
  }
  return `${formatter.format(range.start)} — ${formatter.format(finalDay)}`;
}