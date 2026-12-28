import {useState} from "react";
import { observer } from 'mobx-react-lite';
import { formatClockDuration } from '../../utils/utils.js';
import './taskArea.scss';
export const TaskArea = observer(({
                             selectedProjectId,
                             newTaskTitle,
                             setNewTaskTitle,
                             store,
                             now,

                         }) => {
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [taskDraft, setTaskDraft] = useState(null);
    const [newTaskProjectId, setNewTaskProjectId] = useState('');
    const [newTaskCategoryId, setNewTaskCategoryId] = useState('');
    const [newCategoryName, setNewCategoryName] = useState('');
    const [editingCategoryId, setEditingCategoryId] = useState(null);
    const [editingCategoryName, setEditingCategoryName] = useState('');
    const [draggingItem, setDraggingItem] = useState(null);
    const [dragTarget, setDragTarget] = useState(null);
    const statusLabels = { todo: 'К выполнению', in_progress: 'В работе', done: 'Готово' };
    const priorityLabels = { low: 'Низкий', medium: 'Обычный', high: 'Высокий' };

    const selectedProject = store.projects.find((project) => project.id === selectedProjectId);
    const composerProjectId = Number(newTaskProjectId || selectedProjectId || store.projects[0]?.id) || null;
    const composerCategories = store.categories.filter((category) => category.projectId === composerProjectId);
    const sortTasks = (tasks) => [...tasks].sort((first, second) =>
        (first.sortOrder || 0) - (second.sortOrder || 0)
        || new Date(second.createdAt || 0) - new Date(first.createdAt || 0));
    const updateDragTarget = (target) => setDragTarget((current) =>
        current?.type === target.type && current?.id === target.id ? current : target);
    const clearDragState = () => {
        setDraggingItem(null);
        setDragTarget(null);
    };
    const handleTaskGroupDragOver = (event, groupKey) => {
        event.preventDefault();
        if (event.target.closest('.task-card, .task-group-heading')) return;
        if (draggingItem?.type === 'task') updateDragTarget({ type: 'task-group', id: groupKey });
    };

    const visibleTasks = selectedProjectId === null
        ? store.tasks
        : store.tasks.filter((task) => task.projectId === selectedProjectId);

    const taskGroups = (selectedProjectId === null ? store.projects : [selectedProject])
        .filter(Boolean)
        .flatMap((project) => {
            const projectTasks = visibleTasks.filter((task) => task.projectId === project.id);
            const groups = store.categories
                .filter((category) => category.projectId === project.id)
                .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0))
                .map((category) => ({
                    key: `category-${category.id}`,
                    projectId: project.id,
                    categoryId: category.id,
                    categoryName: category.name,
                    projectName: project.name,
                    tasks: sortTasks(projectTasks.filter((task) => task.categoryId === category.id)),
                }))
                .filter((group) => selectedProjectId !== null || group.tasks.length);
            const uncategorized = sortTasks(projectTasks.filter((task) => !task.categoryId));
            if (uncategorized.length) {
                groups.push({
                    key: `uncategorized-${project.id}`,
                    categoryId: null,
                    categoryName: 'Без категории',
                    projectName: project.name,
                    tasks: uncategorized,
                });
            }
            return groups;
        });

    const saveTask = async (taskId) => {
        const saved = await store.updateTask(taskId, {
            title: taskDraft.title,
            description: taskDraft.description,
            dueDate: taskDraft.dueDate || null,
            priority: taskDraft.priority,
            categoryId: taskDraft.categoryId ? Number(taskDraft.categoryId) : null,
        });
        if (saved) {
            setEditingTaskId(null);
            setTaskDraft(null);
        }
    };

    const submitTask = async (event) => {
        event.preventDefault();
        if (!newTaskTitle.trim() || !composerProjectId) return;
        const task = await store.createTask({
            title: newTaskTitle.trim(),
            projectId: composerProjectId,
            categoryId: newTaskCategoryId ? Number(newTaskCategoryId) : null,
        });
        if (task) setNewTaskTitle('');
    };

    const submitCategory = async (event) => {
        event.preventDefault();
        if (!selectedProjectId || !newCategoryName.trim()) return;
        const category = await store.createCategory(selectedProjectId, newCategoryName.trim());
        if (category) setNewCategoryName('');
    };

    const submitCategoryEdit = async (event) => {
        event.preventDefault();
        if (!editingCategoryName.trim()) return;
        const category = await store.updateCategory(editingCategoryId, { name: editingCategoryName.trim() });
        if (category) setEditingCategoryId(null);
    };

    const deleteCategory = async (category) => {
        if (window.confirm(`Удалить категорию «${category.name}»? Её задачи останутся без категории.`)) {
            await store.deleteCategory(category.id);
        }
    };

    const handleTaskDrop = (event, targetCategoryId, targetTask = null) => {
        event.preventDefault();
        event.stopPropagation();
        const dragged = event.dataTransfer.getData('text/plain');
        if (!dragged.startsWith('task:')) return;
        const draggedId = Number(dragged.slice(5));
        const draggedTask = store.tasks.find((task) => task.id === draggedId);
        if (!draggedTask || (targetTask && targetTask.projectId !== draggedTask.projectId)) return;
        if (targetTask?.id === draggedId) return;
        const projectId = draggedTask.projectId;
        const projectCategories = store.categories
            .filter((category) => category.projectId === projectId)
            .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0));
        if (targetCategoryId !== null && !projectCategories.some((category) => category.id === targetCategoryId)) return;

        const groups = new Map([[null, []], ...projectCategories.map((category) => [category.id, []])]);
        store.tasks
            .filter((task) => task.projectId === projectId)
            .forEach((task) => {
                if (!groups.has(task.categoryId)) return;
                groups.get(task.categoryId).push(task);
            });
        groups.forEach((tasks, categoryId) => groups.set(categoryId, sortTasks(tasks)));
        const source = groups.get(draggedTask.categoryId);
        const sourceIndex = source.findIndex((task) => task.id === draggedId);
        if (sourceIndex === -1) return;
        source.splice(sourceIndex, 1);
        const destination = groups.get(targetCategoryId);
        const targetIndex = targetTask
            ? destination.findIndex((task) => task.id === targetTask.id)
            : -1;
        const insertAfter = targetTask
            && event.clientY >= event.currentTarget.getBoundingClientRect().top
                + event.currentTarget.getBoundingClientRect().height / 2;
        const insertAt = targetIndex === -1 ? destination.length : targetIndex + (insertAfter ? 1 : 0);
        destination.splice(insertAt, 0, draggedTask);

        const orderedTasks = [...projectCategories.map((category) => category.id), null]
            .flatMap((categoryId) => groups.get(categoryId).map((task) => ({ id: task.id, categoryId })));
        store.reorderProjectTasks(projectId, orderedTasks);
    };

    const handleCategoryDrop = (event, projectId, targetCategoryId) => {
        const dragged = event.dataTransfer.getData('text/plain');
        if (!dragged.startsWith('category:')) return;
        event.preventDefault();
        event.stopPropagation();
        const draggedId = Number(dragged.slice(9));
        if (draggedId === targetCategoryId) return;
        const categories = store.categories
            .filter((category) => category.projectId === projectId)
            .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0));
        const draggedIndex = categories.findIndex((category) => category.id === draggedId);
        const targetIndex = categories.findIndex((category) => category.id === targetCategoryId);
        if (draggedIndex === -1 || targetIndex === -1) return;
        const [category] = categories.splice(draggedIndex, 1);
        const targetPosition = categories.findIndex((item) => item.id === targetCategoryId);
        const rect = event.currentTarget.getBoundingClientRect();
        const insertAfter = event.clientY >= rect.top + rect.height / 2;
        categories.splice(targetPosition + (insertAfter ? 1 : 0), 0, category);
        store.reorderProjectCategories(projectId, categories.map((item) => item.id));
    };

    const updateTaskDraft = (key, value) => setTaskDraft((draft) => ({ ...draft, [key]: value }));


    return (
        <section className="task-area">
            <div className="page-heading">
                <div>
                    <span className="eyebrow">{selectedProject ? 'ПРОЕКТ' : 'ОБЗОР'}</span>
                    <h2>{selectedProject?.name || 'Все задачи'}</h2>
                </div>
            </div>

            <form className="task-composer panel" onSubmit={submitTask}>
                <span className="composer-plus">+</span>
                <input
                    value={newTaskTitle}
                    onChange={(event) => setNewTaskTitle(event.target.value)}
                    placeholder="Добавить задачу..."
                    aria-label="Название новой задачи"
                    maxLength={200}
                />
                <select
                    aria-label="Проект задачи"
                    value={newTaskProjectId || selectedProjectId || store.projects[0]?.id || ''}
                    onChange={(event) => {
                        setNewTaskProjectId(event.target.value);
                        setNewTaskCategoryId('');
                    }}
                    disabled={!store.projects.length}
                >
                    {!store.projects.length && <option value="">Сначала создайте проект</option>}
                    {store.projects.map((project) => <option value={project.id}
                                                             key={project.id}>{project.name}</option>)}
                </select>
                <select
                    aria-label="Категория задачи"
                    value={newTaskCategoryId}
                    onChange={(event) => setNewTaskCategoryId(event.target.value)}
                    disabled={!composerCategories.length}
                >
                    <option value="">Без категории</option>
                    {composerCategories.map((category) => (
                        <option value={category.id} key={category.id}>{category.name}</option>
                    ))}
                </select>
                <button className="primary-button" type="submit"
                        disabled={!store.projects.length || !newTaskTitle.trim()}>Добавить
                </button>
            </form>

            <div className="task-list-header">
                <div><span>Задачи</span><span className="task-count">{visibleTasks.length}</span></div>
                <div className="task-list-tools">
                    <div className="legend"><span><i className="legend-dot todo-dot"/>К выполнению</span><span><i
                        className="legend-dot progress-dot"/>В работе</span></div>
                    {selectedProject && (
                        <form className="new-category-form" onSubmit={submitCategory}>
                            <input
                                aria-label="Название новой категории"
                                placeholder="Новая категория"
                                maxLength={80}
                                value={newCategoryName}
                                onChange={(event) => setNewCategoryName(event.target.value)}
                            />
                            <button type="submit" disabled={!newCategoryName.trim()}>+</button>
                        </form>
                    )}
                </div>
            </div>

            <div className="task-list">
                {store.loading && <div className="empty-state">Загружаем рабочее пространство…</div>}
                {!store.loading && visibleTasks.length === 0 && (
                    <div className="empty-state panel">
                        <div className="empty-illustration">✓</div>
                        <strong>Здесь пока пусто</strong>
                        <span>Добавьте первую задачу и начните отслеживать время.</span>
                    </div>
                )}
                {taskGroups.map((group) => (
                    <div
                        className={`task-group ${dragTarget?.type === 'task-group' && dragTarget.id === group.key ? 'task-drop-target' : ''}`}
                        key={group.key}
                        onDragOver={(event) => handleTaskGroupDragOver(event, group.key)}
                        onDragLeave={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget)
                                && dragTarget?.type === 'task-group' && dragTarget.id === group.key) {
                                setDragTarget(null);
                            }
                        }}
                        onDrop={(event) => handleTaskDrop(event, group.categoryId)}
                    >
                        <div
                            className={[
                                'task-group-heading',
                                group.categoryId !== null ? 'draggable-category' : '',
                                draggingItem?.type === 'category' && draggingItem.id === group.categoryId ? 'is-dragging' : '',
                                dragTarget?.type === 'category' && dragTarget.id === group.categoryId
                                    || dragTarget?.type === 'task-group' && dragTarget.id === group.key
                                    ? 'drop-target'
                                    : '',
                            ].filter(Boolean).join(' ')}
                            draggable={group.categoryId !== null && editingCategoryId !== group.categoryId}
                            title={group.categoryId !== null ? 'Перетащите, чтобы изменить порядок категории' : undefined}
                            onDragStart={(event) => {
                                if (group.categoryId === null) return;
                                if (event.target.closest('button, input')) {
                                    event.preventDefault();
                                    return;
                                }
                                setDraggingItem({ type: 'category', id: group.categoryId });
                                event.dataTransfer.setData('text/plain', `category:${group.categoryId}`);
                                event.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={clearDragState}
                            onDragOver={(event) => {
                                event.preventDefault();
                                if (draggingItem?.type === 'category' && draggingItem.id !== group.categoryId) {
                                    updateDragTarget({ type: 'category', id: group.categoryId });
                                } else if (draggingItem?.type === 'task') {
                                    updateDragTarget({ type: 'task-group', id: group.key });
                                }
                            }}
                            onDrop={(event) => handleCategoryDrop(event, group.projectId, group.categoryId)}
                        >
                            {group.categoryId !== null && editingCategoryId === group.categoryId ? (
                                <form
                                    className="category-edit-form"
                                    onSubmit={submitCategoryEdit}
                                    onMouseDown={(event) => event.stopPropagation()}
                                >
                                    <input
                                        aria-label="Новое название категории"
                                        maxLength={80}
                                        autoFocus
                                        value={editingCategoryName}
                                        onChange={(event) => setEditingCategoryName(event.target.value)}
                                    />
                                    <button type="submit" disabled={!editingCategoryName.trim()}
                                            aria-label="Сохранить категорию">✓</button>
                                    <button type="button" onClick={() => setEditingCategoryId(null)}
                                            aria-label="Отменить переименование">×</button>
                                </form>
                            ) : (
                                <span>{group.categoryName}</span>
                            )}
                            {selectedProjectId === null && <small>{group.projectName}</small>}
                            <span className="task-group-count">{group.tasks.length}</span>
                            {selectedProjectId !== null && group.categoryId !== null
                                && editingCategoryId !== group.categoryId && (
                                <div className="category-actions">
                                    <button
                                        type="button"
                                        title="Переименовать категорию"
                                        aria-label={`Переименовать категорию ${group.categoryName}`}
                                        onClick={() => {
                                            setEditingCategoryId(group.categoryId);
                                            setEditingCategoryName(group.categoryName);
                                        }}
                                    >✎</button>
                                    <button
                                        type="button"
                                        title="Удалить категорию"
                                        aria-label={`Удалить категорию ${group.categoryName}`}
                                        onClick={() => deleteCategory({
                                            id: group.categoryId,
                                            name: group.categoryName,
                                        })}
                                    >×</button>
                                </div>
                            )}
                        </div>
                        {group.tasks.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    const timerIsForTask = store.activeTimer?.taskId === task.id;
                    const isDragTarget = dragTarget?.type === 'task' && dragTarget.id === task.id;
                    return (
                        <article
                            className={[
                                'task-card',
                                'panel',
                                task.status === 'done' ? 'task-done' : '',
                                draggingItem?.type === 'task' && draggingItem.id === task.id ? 'is-dragging' : '',
                                isDragTarget ? 'drop-target' : '',
                            ].filter(Boolean).join(' ')}
                            key={task.id}
                            draggable={!isEditing}
                            title={!isEditing ? 'Перетащите для сортировки или переноса в категорию' : undefined}
                            onDragStart={(event) => {
                                setDraggingItem({ type: 'task', id: task.id });
                                event.dataTransfer.setData('text/plain', `task:${task.id}`);
                                event.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={clearDragState}
                            onDragOver={(event) => {
                                event.preventDefault();
                                if (draggingItem?.type === 'task' && draggingItem.id !== task.id) {
                                    updateDragTarget({ type: 'task', id: task.id });
                                }
                            }}
                            onDrop={(event) => handleTaskDrop(event, group.categoryId, task)}
                        >
                            <div className="task-main-row">
                    <span className={`status-mark status-${task.status}`} title={statusLabels[task.status]}>
                      {task.status === 'done' ? '✓' : task.status === 'in_progress' ? '◷' : ''}
                    </span>
                                {isEditing ? (
                                    <input
                                        className="edit-title"
                                        value={taskDraft.title}
                                        onChange={(event) => updateTaskDraft('title', event.target.value)}
                                        aria-label="Название задачи"
                                    />
                                ) : (
                                    <div className="task-title-block">
                                        <strong>{task.title}</strong>
                                        <span
                                            className="task-project-name">{task.project?.name || store.projects.find((project) => project.id === task.projectId)?.name}</span>
                                    </div>
                                )}
                                <span className="task-timer-elapsed">
                                    {formatClockDuration((task.durationMs || 0) + (timerIsForTask
                                      ? now - new Date(store.activeTimer.startedAt).getTime()
                                      : 0))}
                                </span>
                                <select
                                    className={`status-select status-${task.status}`}
                                    value={task.status}
                                    onChange={(event) => store.updateTask(task.id, {status: event.target.value})}
                                    aria-label="Статус задачи"
                                >
                                    {Object.entries(statusLabels).map(([value, label]) => <option value={value}
                                                                                                  key={value}>{label}</option>)}
                                </select>
                                {!isEditing && (
                                    <span
                                        className={`priority-badge priority-${task.priority}`}>{priorityLabels[task.priority]}</span>
                                )}
                                {timerIsForTask ? (
                                    <button className="timer-button timer-active" onClick={() => store.stopTimer()}
                                            title="Остановить таймер">■</button>
                                ) : (
                                    <button
                                        className="timer-button"
                                        onClick={() => store.startTimer(task.id)}
                                        disabled={Boolean(store.activeTimer)}
                                        title={store.activeTimer ? 'Сначала остановите активный таймер' : 'Запустить таймер'}
                                    >▶</button>
                                )}
                                <button
                                    className="task-action"
                                    title={isEditing ? 'Отмена' : 'Редактировать задачу'}
                                    onClick={() => {
                                        if (isEditing) {
                                            setEditingTaskId(null);
                                            setTaskDraft(null);
                                        } else {
                                            setEditingTaskId(task.id);
                                            setTaskDraft({
                                                title: task.title,
                                                description: task.description || '',
                                                dueDate: task.dueDate || '',
                                                priority: task.priority,
                                                categoryId: task.categoryId || '',
                                            });
                                        }
                                    }}
                                >{isEditing ? '×' : '✎'}</button>
                                <button
                                    className="task-action delete-task"
                                    title="Удалить задачу"
                                    disabled={timerIsForTask}
                                    onClick={() => window.confirm(`Удалить задачу «${task.title}»?`) && store.deleteTask(task.id)}
                                >×
                                </button>
                            </div>
                            {isEditing ? (
                                <div className="task-edit-panel">
                      <textarea
                          placeholder="Описание задачи"
                          value={taskDraft.description}
                          onChange={(event) => updateTaskDraft('description', event.target.value)}
                      />
                                    <label>Срок <input type="date" value={taskDraft.dueDate}
                                                       onChange={(event) => updateTaskDraft('dueDate', event.target.value)}/></label>
                                    <label>Приоритет
                                        <select value={taskDraft.priority}
                                                onChange={(event) => updateTaskDraft('priority', event.target.value)}>
                                            {Object.entries(priorityLabels).map(([value, label]) => <option
                                                value={value} key={value}>{label}</option>)}
                                        </select>
                                    </label>
                                    <label>Категория
                                        <select value={taskDraft.categoryId}
                                                onChange={(event) => updateTaskDraft('categoryId', event.target.value)}>
                                            <option value="">Без категории</option>
                                            {store.categories
                                                .filter((category) => category.projectId === task.projectId)
                                                .map((category) => <option value={category.id}
                                                                           key={category.id}>{category.name}</option>)}
                                        </select>
                                    </label>
                                    <button className="primary-button" onClick={() => saveTask(task.id)}>Сохранить
                                    </button>
                                </div>
                            ) : (
                                <div className="task-meta">
                                    {task.description && <span className="task-description">{task.description}</span>}
                                    {task.dueDate && <span
                                        className="due-date">◷ {new Intl.DateTimeFormat('ru-RU').format(new Date(`${task.dueDate}T00:00:00`))}</span>}
                                </div>
                            )}
                        </article>
                    );
                        })}
                    </div>
                ))}
            </div>
        </section>

    )
});