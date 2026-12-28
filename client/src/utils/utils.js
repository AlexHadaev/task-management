export const formatDuration = (durationMs) => {
    const totalMinutes = Math.floor(Math.max(0, durationMs) / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${hours} ч ${String(minutes).padStart(2, '0')} мин`;
}