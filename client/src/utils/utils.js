export const formatDuration = (durationMs, includeSeconds = false) => {
    const totalMinutes = Math.floor(Math.max(0, durationMs) / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const formattedDuration = `${hours} ч ${String(minutes).padStart(2, '0')} мин`;
    if (!includeSeconds) return formattedDuration;

    const seconds = Math.floor(Math.max(0, durationMs) / 1000) % 60;
    return `${formattedDuration} ${String(seconds).padStart(2, '0')} сек`;
}

export const formatClockDuration = (durationMs) => {
    const totalSeconds = Math.floor(Math.max(0, durationMs) / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = totalSeconds % 60;
    return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
}

export const formatCompactDuration = (durationMs) => {
    const totalMinutes = Math.floor(durationMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours) return `${hours}ч ${minutes}м`;
    return minutes ? `${minutes}м` : '—';
}