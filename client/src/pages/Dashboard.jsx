import {useContext, useEffect, useMemo, useState} from "react";
import { observer } from 'mobx-react-lite';
import {Context} from "../main.jsx";
import {SidebarPanel} from "../components/sidebarPanel/SidebarPanel.jsx";
import {TaskArea} from "../components/taskArea/TaskArea.jsx";
import {ReportPanel} from "../components/reportPanel/ReportPanel.jsx";
import {formatPeriod, getPeriodRange} from "../utils/datePeriods.js";

export const Dashboard = observer(() => {
    const {store} = useContext(Context);
    const [selectedProjectId, setSelectedProjectId] = useState(() => {
        const saved = window.localStorage.getItem('selectedProjectId');
        return saved === null ? null : Number(saved) || null;
    });
    const [newProjectName, setNewProjectName] = useState('');
    const [editingProject, setEditingProject] = useState(null);
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [periodType, setPeriodType] = useState('week');
    const [periodOffset, setPeriodOffset] = useState(0);
    const [now, setNow] = useState(Date.now());

    const reportRange = useMemo(() => getPeriodRange(periodType, periodOffset), [periodType, periodOffset]);
    const periodLabel = formatPeriod(periodType, reportRange);


    useEffect(() => { store.loadWorkspace(); }, []);

    useEffect(() => {
        if (selectedProjectId === null) {
            window.localStorage.removeItem('selectedProjectId');
        } else {
            window.localStorage.setItem('selectedProjectId', String(selectedProjectId));
        }
    }, [selectedProjectId]);

    useEffect(() => {
        if (selectedProjectId !== null && !store.loading
            && store.projects.length && !store.projects.some((project) => project.id === selectedProjectId)) {
            setSelectedProjectId(null);
        }
    }, [selectedProjectId, store.loading, store.projects]);

    useEffect(() => {
        store.loadReport(reportRange.from, reportRange.to);
        const refresh = setInterval(() => store.loadReport(reportRange.from, reportRange.to), 60000);
        return () => clearInterval(refresh);
    }, [reportRange.from, reportRange.to]);

    useEffect(() => {
        if (!store.activeTimer) return undefined;
        setNow(Date.now());
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [store.activeTimer?.id]);
    return (
        <main className="dashboard">
            <SidebarPanel
                selectedProjectId={selectedProjectId}
                setSelectedProjectId={setSelectedProjectId}
                store={store}
                editingProject={editingProject}
                setEditingProject={setEditingProject}
                newProjectName={newProjectName}
                setNewProjectName={setNewProjectName}
            />

            <TaskArea
                selectedProjectId={selectedProjectId}
                setSelectedProjectId={setSelectedProjectId}
                newTaskTitle={newTaskTitle}
                setNewTaskTitle={setNewTaskTitle}
                store={store}
                now={now}
            />
            <ReportPanel
                store={store}
                periodType={periodType}
                setPeriodType={setPeriodType}
                setPeriodOffset={setPeriodOffset}
                periodLabel={periodLabel}
            />
        </main>
  )
})