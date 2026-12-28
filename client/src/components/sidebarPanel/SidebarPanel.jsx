import { observer } from 'mobx-react-lite';

export const SidebarPanel = observer(({
                                 selectedProjectId,
                                 setSelectedProjectId,
                                 store,
                                 editingProject,
                                 setEditingProject,
                                 newProjectName,
                                 setNewProjectName
                             }) => {
    const saveProjectName = async (event) => {
        event.preventDefault();
        if (!editingProject?.name.trim()) return;
        const updated = await store.updateProject(editingProject.id, {name: editingProject.name.trim()});
        if (updated) setEditingProject(null);
    };
    const submitProject = async (event) => {
        event.preventDefault();
        if (!newProjectName.trim()) return;
        const project = await store.createProject({name: newProjectName.trim()});
        if (project) {
            setSelectedProjectId(project.id);
            setNewProjectName('');
        }
    };
    return (
        <aside className="sidebar panel">
            <div className="sidebar-heading">
                <span className="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</span>
                <h1>Мои проекты</h1>
            </div>
            <button
                className={`project-link all-projects ${selectedProjectId === null ? 'selected' : ''}`}
                onClick={() => setSelectedProjectId(null)}
            >
                <span className="project-icon all-icon">⌘</span>
                <span>Все задачи</span>
                <span className="project-count">{store.tasks.length}</span>
            </button>

            <div className="project-list-label">ПРОЕКТЫ <span>{store.projects.length}</span></div>
            <div className="project-list">
                {store.projects.map((project) => (
                    <div className={`project-row ${selectedProjectId === project.id ? 'selected' : ''}`}
                         key={project.id}>
                        <button className="project-link" onClick={() => setSelectedProjectId(project.id)}>
                            <span className="project-icon" style={{'--project-color': project.color}}>●</span>
                            <span className="project-name">{project.name}</span>
                            <span
                                className="project-count">{store.tasks.filter((task) => task.projectId === project.id).length}</span>
                        </button>
                        <div className="project-actions">
                            <button
                                title="Переименовать проект"
                                onClick={() => setEditingProject({id: project.id, name: project.name})}
                            >✎
                            </button>
                            <button
                                title="Удалить проект"
                                onClick={async () => {
                                    if (window.confirm(`Удалить проект «${project.name}» и его задачи?`)) {
                                        const deleted = await store.deleteProject(project.id);
                                        if (deleted && selectedProjectId === project.id) setSelectedProjectId(null);
                                    }
                                }}
                            >×
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {editingProject && (
                <form className="inline-edit-form" onSubmit={saveProjectName}>
                    <input
                        aria-label="Название проекта"
                        autoFocus
                        value={editingProject.name}
                        onChange={(event) => setEditingProject({...editingProject, name: event.target.value})}
                    />
                    <button className="icon-button" type="submit" aria-label="Сохранить">✓</button>
                    <button className="icon-button" type="button" onClick={() => setEditingProject(null)}
                            aria-label="Отмена">×
                    </button>
                </form>
            )}

            <form className="new-project-form" onSubmit={submitProject}>
                <input
                    value={newProjectName}
                    onChange={(event) => setNewProjectName(event.target.value)}
                    placeholder="Название проекта"
                    aria-label="Название нового проекта"
                    maxLength={120}
                />
                <button className="icon-button add-project" type="submit" aria-label="Добавить проект">+</button>
            </form>

            <div className="sidebar-tip">
                <div className="tip-icon">✦</div>
                <strong>Маленькие шаги</strong>
                <p>Каждая задача приближает к большой цели.</p>
            </div>
        </aside>

    );
});
