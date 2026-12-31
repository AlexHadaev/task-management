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

    return (
        <main className="dashboard">
            <SidebarPanel
                selectedProjectId={selectedProjectId}
                setSelectedProjectId={setSelectedProjectId}
                editingProject={editingProject}
                setEditingProject={setEditingProject}
                newProjectName={newProjectName}
                setNewProjectName={setNewProjectName}
            />

            <TaskArea
                selectedProjectId={selectedProjectId}
                setSelectedProjectId={setSelectedProjectId}
            />
            <ReportPanel/>
        </main>
  )
})