import {formatDuration} from "../../utils/utils.js";
import { observer } from 'mobx-react-lite';
import { Link } from 'react-router-dom';
import {useContext, useEffect, useMemo, useState} from "react";
import {Context} from "../../main.jsx";
import {formatPeriod, getPeriodRange} from "../../utils/datePeriods.js";

export const ReportPanel = observer(() => {
    const {store} = useContext(Context);
    const [periodType, setPeriodType] = useState('week');
    const [periodOffset, setPeriodOffset] = useState(0);

    const reportRange = useMemo(() => getPeriodRange(periodType, periodOffset), [periodType, periodOffset]);
    const periodLabel = formatPeriod(periodType, reportRange);

    useEffect(() => {
        store.loadReport(reportRange.from, reportRange.to);
        const refresh = setInterval(() => store.loadReport(reportRange.from, reportRange.to), 60000);
        return () => clearInterval(refresh);
    }, [reportRange.from, reportRange.to]);

    return (
        <aside className="report-panel panel">
            <div className="report-heading">
                <div>
                    <span className="eyebrow">АНАЛИТИКА</span>
                    <h2>Учёт времени</h2>
                </div>
                <div className="report-icon">◷</div>
            </div>
            <div className="report-tabs" role="tablist" aria-label="Период отчёта">
                <button className={periodType === 'week' ? 'active' : ''} onClick={() => {
                    setPeriodType('week');
                    setPeriodOffset(0);
                }}>Неделя
                </button>
                <button className={periodType === 'month' ? 'active' : ''} onClick={() => {
                    setPeriodType('month');
                    setPeriodOffset(0);
                }}>Месяц
                </button>
            </div>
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
            <div className="total-time-label">ВСЕГО ЗА ПЕРИОД</div>
            <div className="total-time">{formatDuration(store.report?.totalMs || 0)}</div>
            <div className="report-period-caption">{periodLabel}</div>

            <div className="report-divider"/>
            <div className="breakdown-heading"><strong>По
                проектам</strong><span>{store.report?.byProject.length || 0}</span></div>
            {!store.report?.byProject.length ? (
                <div className="report-empty">Записи появятся здесь после работы с таймером.</div>
            ) : (
                <div className="breakdown-list">
                    {store.report.byProject.map((item, index) => {
                        const color = store.projects.find((project) => project.id === item.projectId)?.color || '#7774e8';
                        const percentage = store.report.totalMs ? Math.max(2, item.durationMs / store.report.totalMs * 100) : 0;
                        return (
                            <div className="breakdown-item" key={item.projectId}>
                                <div className="breakdown-label"><span className="project-dot"
                                                                       style={{'--project-color': color}}/>
                                    <span>{item.projectName}</span><strong>{formatDuration(item.durationMs)}</strong>
                                </div>
                                <div className="progress-track"><span
                                    style={{width: `${percentage}%`, '--bar-color': color}}/></div>
                                <span className="sr-only">{index + 1}</span>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="breakdown-heading task-breakdown-heading"><strong>По
                задачам</strong><span>{store.report?.byTask.length || 0}</span></div>
            <div className="report-task-list">
                {store.report?.byTask.slice(0, 5).map((item) => (
                    <div className="report-task" key={item.taskId}>
                        <span title={item.taskTitle}>{item.taskTitle}</span>
                        <strong>{formatDuration(item.durationMs)}</strong>
                    </div>
                ))}
                {store.report?.byTask.length > 5 &&
                    <div className="more-tasks">Ещё {store.report.byTask.length - 5} задач в отчёте</div>}
            </div>

            <div className="report-footer"><span className="report-footer-icon">↗</span> Отчёт обновляется автоматически
            </div>
            <Link className="report-details-link" to="/analytics">
                Подробная аналитика <span aria-hidden="true">→</span>
            </Link>
        </aside>

    )
});