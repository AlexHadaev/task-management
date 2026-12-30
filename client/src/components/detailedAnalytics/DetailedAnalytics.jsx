import { useContext, useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { formatDuration, formatCompactDuration } from '../../utils/utils.js';
import { filterReportByProject, getDailyBreakdown } from '../../utils/analytics.js';
import { Link, useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '../../api/api.js';
import { Context } from '../../main.jsx';
import './detailedAnalytics.scss';

const dateLabel = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
const fullDateLabel = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
});
const monthYearLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const timeLabel = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const INITIAL_SESSION_COUNT = 5;
const SESSION_BATCH_SIZE = 10;


export const DetailedAnalytics = observer(({
                                               store,
                                               periodType,
                                               setPeriodType,
                                               setPeriodOffset,
                                               periodLabel
                                           }) => {
    const report = store.reportScope === 'all' ? store.report : null;
    const [searchParams, setSearchParams] = useSearchParams();
    const { authStore: currentAuthStore } = useContext(Context);
    const isAdmin = currentAuthStore.user?.role === 'admin';
    const currentUserId = currentAuthStore.user?.id;
    const [users, setUsers] = useState([]);
    const [usersError, setUsersError] = useState('');
    const requestedUserParam = searchParams.get('userId');
    const requestedUserId = requestedUserParam && /^\d+$/.test(requestedUserParam)
        ? Number(requestedUserParam)
        : null;
    const selectedUserId = Number.isSafeInteger(requestedUserId) && requestedUserId > 0
        && (isAdmin || requestedUserId === currentUserId)
        ? requestedUserId
        : null;
    const projectParam = Number(searchParams.get('projectId'));
    const selectedProjectId = Number.isSafeInteger(projectParam) && projectParam > 0 ? projectParam : null;
    const visibleReport = useMemo(() => filterReportByProject(report, selectedProjectId), [report, selectedProjectId]);
    const daily = useMemo(() => getDailyBreakdown(visibleReport), [visibleReport]);
    const calendarCells = useMemo(() => {
        if (!daily.length) return [];
        const leadingCells = (daily[0].date.getDay() + 6) % 7;
        const cells = [...Array(leadingCells).fill(null), ...daily];
        const trailingCells = (7 - cells.length % 7) % 7;
        return [...cells, ...Array(trailingCells).fill(null)];
    }, [daily]);
    const firstCalendarMonth = daily.length ? monthYearLabel.format(daily[0].date) : '';
    const lastCalendarMonth = daily.length ? monthYearLabel.format(daily[daily.length - 1].date) : '';
    const calendarPeriodLabel = firstCalendarMonth === lastCalendarMonth
        ? firstCalendarMonth
        : `${firstCalendarMonth} — ${lastCalendarMonth}`;
    const entries = visibleReport?.entries || [];
    const [visibleSessionCount, setVisibleSessionCount] = useState(INITIAL_SESSION_COUNT);
    useEffect(() => {
        setVisibleSessionCount(INITIAL_SESSION_COUNT);
    }, [selectedProjectId, selectedUserId, periodType, report]);
    useEffect(() => {
        if (!isAdmin) return undefined;
        let isCurrent = true;
        setUsersError('');
        api.get('/admin/users')
            .then(({ data }) => {
                if (isCurrent) setUsers(data);
            })
            .catch((error) => {
                if (isCurrent) setUsersError(getErrorMessage(error));
            });
        return () => { isCurrent = false; };
    }, [isAdmin]);
    useEffect(() => {
        if (isAdmin || !requestedUserId || requestedUserId === currentUserId) return;
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('userId');
        setSearchParams(nextParams, { replace: true });
    }, [currentUserId, isAdmin, requestedUserId, searchParams, setSearchParams]);
    const totalMs = visibleReport?.totalMs || 0;
    const averageSessionMs = entries.length ? totalMs / entries.length : 0;
    const busiestDay = daily.reduce((best, day) => day.durationMs > (best?.durationMs || 0) ? day : best, null);
    const maxDailyMs = Math.max(1, ...daily.map((day) => day.durationMs));
    const maxProjectMs = Math.max(1, ...(visibleReport?.byProject || []).map((project) => project.durationMs));
    const maxUserMs = Math.max(1, ...(visibleReport?.byUser || []).map((user) => user.durationMs));
    const recentEntries = [...entries].sort((first, second) =>
        new Date(second.startedAt) - new Date(first.startedAt));
    const displayedEntries = recentEntries.slice(0, visibleSessionCount);
    const setSelectedProject = (event) => {
        const nextParams = new URLSearchParams(searchParams);
        if (event.target.value) nextParams.set('projectId', event.target.value);
        else nextParams.delete('projectId');
        setSearchParams(nextParams);
    };
    const setSelectedUser = (event) => {
        const nextParams = new URLSearchParams(searchParams);
        if (event.target.value) nextParams.set('userId', event.target.value);
        else nextParams.delete('userId');
        setSearchParams(nextParams);
    };

    return (
        <section className="analytics-view">
            <div className="analytics-page-heading">
                <Link className="analytics-back" to="/">← К задачам</Link>
                <span className="eyebrow">АНАЛИТИКА</span>
                <h1>Подробная аналитика</h1>
                <p>{periodLabel}</p>
            </div>

            <div className="analytics-controls">
                <div className="report-tabs" role="tablist" aria-label="Период отчёта">
                    <button className={periodType === 'week' ? 'active' : ''} onClick={() => {
                        setPeriodType('week');
                        setPeriodOffset(0);
                    }}>Неделя</button>
                    <button className={periodType === 'month' ? 'active' : ''} onClick={() => {
                        setPeriodType('month');
                        setPeriodOffset(0);
                    }}>Месяц</button>
                </div>
                <label className="analytics-project-filter">
                    <span>Проект</span>
                    <select value={selectedProjectId || ''} onChange={setSelectedProject}>
                        <option value="">Все проекты</option>
                        {store.projects.map((project) => (
                            <option key={project.id} value={project.id}>{project.name}</option>
                        ))}
                    </select>
                </label>
                <label className="analytics-project-filter">
                    <span>Пользователь</span>
                    <select value={selectedUserId || ''} onChange={setSelectedUser}>
                        <option value="">Все пользователи</option>
                        {isAdmin ? users.map((user) => (
                            <option key={user.id} value={user.id}>{user.name}</option>
                        )) : currentAuthStore.user && (
                            <option value={currentUserId}>{currentAuthStore.user.name} (вы)</option>
                        )}
                    </select>
                </label>
                <div className="period-control">
                    <button
                        onClick={() => setPeriodOffset((offset) => offset - 1)}
                        aria-label="Предыдущий период"
                        title="Предыдущий период"
                    >‹</button>
                    <button className="today-button" onClick={() => setPeriodOffset(0)}>Сегодня</button>
                    <button
                        onClick={() => setPeriodOffset((offset) => offset + 1)}
                        aria-label="Следующий период"
                        title="Следующий период"
                    >›</button>
                </div>
            </div>
            {usersError && <p className="auth-error" role="alert">{usersError}</p>}

            {!report ? (
                <div className="analytics-empty">Загружаем аналитику…</div>
            ) : (
                <>
                    <div className="analytics-summary">
                        <article className="analytics-card summary-card">
                            <span>Всего за период</span>
                            <strong>{formatDuration(totalMs)}</strong>
                        </article>
                        <article className="analytics-card summary-card">
                            <span>Сессий</span>
                            <strong>{entries.length}</strong>
                        </article>
                        <article className="analytics-card summary-card">
                            <span>Средняя сессия</span>
                            <strong>{formatDuration(averageSessionMs)}</strong>
                        </article>
                        <article className="analytics-card summary-card">
                            <span>Самый активный день</span>
                            <strong>{busiestDay?.durationMs ? formatDuration(busiestDay.durationMs) : '—'}</strong>
                            {busiestDay?.durationMs > 0 && <small>{dateLabel.format(busiestDay.date)}</small>}
                        </article>
                    </div>

                    <div className="analytics-grid">
                        <section className="analytics-card">
                            <div className="analytics-section-heading">
                                <h2>Активность по дням</h2>
                                <span>{calendarPeriodLabel}</span>
                            </div>
                            {daily.length ? (
                                <div className="activity-calendar" role="group" aria-label="Календарь активности по дням">
                                    <div className="calendar-weekdays" aria-hidden="true">
                                        {weekdays.map((weekday) => <span key={weekday}>{weekday}</span>)}
                                    </div>
                                    <div className="calendar-grid" role="list">
                                        {calendarCells.map((day, index) => {
                                            if (!day) return <span className="calendar-blank" aria-hidden="true" key={`blank-${index}`} />;
                                            const level = day.durationMs
                                                ? Math.max(1, Math.ceil(day.durationMs / maxDailyMs * 4))
                                                : 0;
                                            const title = `${fullDateLabel.format(day.date)}: ${formatDuration(day.durationMs)}`;
                                            return (
                                                <div
                                                    className="calendar-day"
                                                    data-level={level}
                                                    key={day.date.toISOString()}
                                                    role="listitem"
                                                    title={title}
                                                    aria-label={title}
                                                >
                                                    <span>{day.date.getDate()}</span>
                                                    <small>{formatCompactDuration(day.durationMs)}</small>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : <p className="analytics-empty">Нет данных за этот период.</p>}
                        </section>

                        <section className="analytics-card">
                            <div className="analytics-section-heading">
                                <h2>{selectedProjectId ? 'Время выбранного проекта' : 'Время по проектам'}</h2>
                                <span>{visibleReport.byProject.length}</span>
                            </div>
                            {visibleReport.byProject.length ? (
                                <div className="analytics-ranking">
                                    {visibleReport.byProject.map((project) => {
                                        const color = store.projects.find((item) => item.id === project.projectId)?.color || '#7774e8';
                                        return (
                                            <div className="analytics-rank-item" key={project.projectId}>
                                                <div className="analytics-rank-label">
                                                    <span className="project-dot" style={{ '--project-color': color }} />
                                                    <span>{project.projectName}</span>
                                                    <strong>{formatDuration(project.durationMs)}</strong>
                                                </div>
                                                <div className="analytics-bar-track">
                                                    <div className="analytics-bar" style={{
                                                        width: `${project.durationMs / maxProjectMs * 100}%`,
                                                        '--bar-color': color
                                                    }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : <p className="analytics-empty">Нет данных за этот период.</p>}
                        </section>
                    </div>

                    <section className="analytics-card analytics-user-breakdown">
                        <div className="analytics-section-heading">
                            <h2>Время по пользователям</h2>
                            <span>{visibleReport.byUser.length}</span>
                        </div>
                        {visibleReport.byUser.length ? (
                            <div className="analytics-ranking">
                                {visibleReport.byUser.map((user) => (
                                    <div className="analytics-rank-item" key={user.userId ?? 'anonymous'}>
                                        <div className="analytics-rank-label">
                                            <span>{user.userName}</span>
                                            <strong>{formatDuration(user.durationMs)}</strong>
                                        </div>
                                        <div className="analytics-bar-track">
                                            <div className="analytics-bar" style={{
                                                width: `${user.durationMs / maxUserMs * 100}%`,
                                                '--bar-color': '#7774e8'
                                            }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : <p className="analytics-empty">Нет данных за этот период.</p>}
                    </section>

                    <div className="analytics-container">
                        <section className="analytics-card analytics-tasks">
                            <div className="analytics-section-heading">
                                <h2>Время по задачам</h2>
                                <span>{visibleReport.byTask.length}</span>
                            </div>
                            {visibleReport.byTask.length ? (
                                <div className="analytics-task-list">
                                    {visibleReport.byTask.map((task, index) => (
                                        <div className="analytics-task-row" key={task.taskId}>
                                            <span className="analytics-rank">{index + 1}</span>
                                            <div>
                                                <strong>{task.taskTitle}</strong>
                                                <small>{task.projectName}</small>
                                            </div>
                                            <strong>{formatDuration(task.durationMs)}</strong>
                                        </div>
                                    ))}
                                </div>
                            ) : <p className="analytics-empty">Нет данных за этот период.</p>}
                        </section>
                        <section className="analytics-card analytics-sessions">
                            <div className="analytics-section-heading">
                                <h2>Сессии учёта времени</h2>
                                <span>{entries.length}</span>
                            </div>
                            {recentEntries.length ? (
                                <>
                                    <div className="analytics-session-list">
                                        {displayedEntries.map((entry) => (
                                            <div className="analytics-session-row" key={entry.entryId}>
                                                <div>
                                                    <strong>{entry.taskTitle}</strong>
                                                    <small>{entry.projectName}</small>
                                                </div>
                                                <span>{new Intl.DateTimeFormat('ru-RU', {
                                                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
                                                }).format(new Date(entry.startedAt))}</span>
                                                <span>{entry.active ? 'Идёт' : entry.endedAt
                                                    ? timeLabel.format(new Date(entry.endedAt))
                                                    : '—'}</span>
                                                <strong>{formatDuration(entry.durationMs)}</strong>
                                            </div>
                                        ))}
                                    </div>
                                    {visibleSessionCount < recentEntries.length && (
                                        <button
                                            className="analytics-load-more"
                                            type="button"
                                            onClick={() => setVisibleSessionCount((count) =>
                                                Math.min(count + SESSION_BATCH_SIZE, recentEntries.length))}
                                        >
                                            Показать ещё 10
                                        </button>
                                    )}
                                </>
                            ) : <p className="analytics-empty">Сессий за этот период пока нет.</p>}
                        </section>
                    </div>

                </>
            )}
        </section>
    );
});
