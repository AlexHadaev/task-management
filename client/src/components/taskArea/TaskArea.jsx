import {useContext, useEffect, useMemo, useState} from "react";
import {observer} from 'mobx-react-lite';
import {formatClockDuration} from '../../utils/utils.js';
import './taskArea.scss';
import {TaskPageHeading} from "../taskPageHeading/TaskPageHeading.jsx";
import {TaskExpandedImage} from "../taskExpandedImage/TaskExpandedImage.jsx";
import {TaskCreateCategory} from "../taskCreateCategory/TaskCreateCategory.jsx";
import {Context} from "../../main.jsx";

export const TaskArea = observer(({
                                      selectedProjectId,
                                  }) => {
    const {store} = useContext(Context);
    const [now, setNow] = useState(Date.now());
    const [newTaskTitle, setNewTaskTitle] = useState('');
    const [editingTaskId, setEditingTaskId] = useState(null);
    const [taskDraft, setTaskDraft] = useState(null);
    const [newTaskProjectId, setNewTaskProjectId] = useState('');
    const [newTaskCategoryId, setNewTaskCategoryId] = useState('');
    const [editingCategoryId, setEditingCategoryId] = useState(null);
    const [editingCategoryName, setEditingCategoryName] = useState('');
    const [draggingItem, setDraggingItem] = useState(null);
    const [dragTarget, setDragTarget] = useState(null);
    const [expandedImage, setExpandedImage] = useState(null);
    const [commentDrafts, setCommentDrafts] = useState({});
    const [expandedTaskIds, setExpandedTaskIds] = useState([]);
    const [activeCategoryKey, setActiveCategoryKey] = useState('task-list');
    const [categoryNavigationSticky, setCategoryNavigationSticky] = useState(() =>
        window.localStorage.getItem('categoryNavigationSticky') !== 'false');
    const statusLabels = {todo: 'К выполнению', in_progress: 'В работе', done: 'Готово'};
    const priorityLabels = {low: 'Низкий', medium: 'Обычный', high: 'Высокий'};
    const getTaskImages = (task) => {
        if (!task?.imageData) return [];
        if (Array.isArray(task.imageData)) return task.imageData.map((image, index) =>
            typeof image === 'string'
                ? {name: `Изображение ${index + 1}`, data: image}
                : {name: image.name || `Изображение ${index + 1}`, data: image.data || ''});
        if (typeof task.imageData !== 'string') return [];
        try {
            const parsed = JSON.parse(task.imageData);
            if (!Array.isArray(parsed)) return [];
            return parsed.map((image, index) =>
                typeof image === 'string'
                    ? {name: `Изображение ${index + 1}`, data: image}
                    : {name: image.name || `Изображение ${index + 1}`, data: image.data || ''});
        } catch {
            return /^data:image\/(jpeg|png|webp);base64,/i.test(task.imageData)
                ? [{name: 'Изображение 1', data: task.imageData}]
                : [];
        }
    };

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
        if (draggingItem?.type === 'task') updateDragTarget({type: 'task-group', id: groupKey});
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
                    projectId: project.id,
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
            imageData: taskDraft.images.length ? JSON.stringify(taskDraft.images) : null,
            dueDate: taskDraft.dueDate || null,
            priority: taskDraft.priority,
            categoryId: taskDraft.categoryId ? Number(taskDraft.categoryId) : null,
            assigneeId: taskDraft.assigneeId ? Number(taskDraft.assigneeId) : null,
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



    const submitCategoryEdit = async (event) => {
        event.preventDefault();
        if (!editingCategoryName.trim()) return;
        const category = await store.updateCategory(editingCategoryId, {name: editingCategoryName.trim()});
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
            .flatMap((categoryId) => groups.get(categoryId).map((task) => ({id: task.id, categoryId})));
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

    const updateTaskDraft = (key, value) => setTaskDraft((draft) => ({...draft, [key]: value}));
    const toggleTaskDetails = (taskId) => setExpandedTaskIds((current) =>
        current.includes(taskId)
            ? current.filter((id) => id !== taskId)
            : [...current, taskId]);
    const handleTaskImages = (event) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (!files.length) return;
        const validFiles = files.filter((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type));
        if (validFiles.length !== files.length) {
            store.error = 'Выберите только изображения JPEG, PNG или WebP';
            return;
        }
        if (validFiles.some((file) => file.size > 5 * 1024 * 1024)) {
            store.error = 'Размер каждого изображения не должен превышать 5 МБ';
            return;
        }
        const availableSlots = 10 - (taskDraft?.images?.length || 0);
        if (availableSlots <= 0) {
            store.error = 'К задаче можно прикрепить не более 10 изображений';
            return;
        }
        validFiles.slice(0, availableSlots).forEach((file) => {
            const reader = new FileReader();
            reader.onload = () => {
                const image = new Image();
                image.onload = () => {
                    const maxSize = 1200;
                    const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round(image.width * scale));
                    canvas.height = Math.max(1, Math.round(image.height * scale));
                    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
                    const imageData = canvas.toDataURL('image/jpeg', 0.82);
                    if (imageData.length > 900000) {
                        store.error = 'Изображение слишком велико после обработки';
                        return;
                    }
                    setTaskDraft((draft) => ({
                        ...draft,
                        images: [
                            ...(draft.images || []),
                            {name: file.name.replace(/\.[^.]+$/, '') || 'Изображение', data: imageData},
                        ].slice(0, 10),
                    }));
                };
                image.src = reader.result;
            };
            reader.readAsDataURL(file);
        });
    };

    useEffect(() => {
        if (!store.activeTimer) return undefined;
        setNow(Date.now());
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, [store.activeTimer?.id]);

    useEffect(() => {
        setActiveCategoryKey('task-list');
    }, [selectedProjectId]);

    const toggleCategoryNavigation = () => {
        setCategoryNavigationSticky((current) => {
            const next = !current;
            window.localStorage.setItem('categoryNavigationSticky', String(next));
            return next;
        });
    };

    const scrollToCategory = (event, anchorId) => {
        event.preventDefault();
        setActiveCategoryKey(anchorId);
        document.getElementById(anchorId)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
        });
    };

    return (
        <section className="task-area">
            <TaskPageHeading selectedProject={selectedProject}/>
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
                    <TaskCreateCategory selectedProjectId={selectedProjectId} selectedProject={selectedProject} />
                </div>
            </div>

            {taskGroups.length > 0 && (
                <nav
                    className={`category-navigation ${categoryNavigationSticky ? '' : 'is-static'}`}
                    aria-label="Навигация по категориям"
                >
                    <button
                        className="category-navigation-toggle"
                        type="button"
                        aria-label={categoryNavigationSticky
                            ? 'Открепить навигацию категорий'
                            : 'Закрепить навигацию категорий'}
                        title={categoryNavigationSticky
                            ? 'Открепить навигацию'
                            : 'Закрепить навигацию'}
                        onClick={toggleCategoryNavigation}
                    >
                        {categoryNavigationSticky ? '◆' : '◇'}
                    </button>
                    <a
                        className={activeCategoryKey === 'task-list' ? 'active' : ''}
                        href="#task-list"
                        onClick={(event) => scrollToCategory(event, 'task-list')}
                    >
                        Все
                    </a>
                    {taskGroups.map((group) => {
                        const anchorId = `task-group-${group.key}`;
                        return (
                            <a
                                className={activeCategoryKey === anchorId ? 'active' : ''}
                                href={`#${anchorId}`}
                                key={group.key}
                                onClick={(event) => scrollToCategory(event, anchorId)}
                            >
                                {selectedProjectId === null
                                    ? `${group.categoryName} · ${group.projectName}`
                                    : group.categoryName}
                                <span>{group.tasks.length}</span>
                            </a>
                        );
                    })}
                </nav>
            )}

            <div className="task-list" id="task-list">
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
                        id={`task-group-${group.key}`}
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
                                setDraggingItem({type: 'category', id: group.categoryId});
                                event.dataTransfer.setData('text/plain', `category:${group.categoryId}`);
                                event.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={clearDragState}
                            onDragOver={(event) => {
                                event.preventDefault();
                                if (draggingItem?.type === 'category' && draggingItem.id !== group.categoryId) {
                                    updateDragTarget({type: 'category', id: group.categoryId});
                                } else if (draggingItem?.type === 'task') {
                                    updateDragTarget({type: 'task-group', id: group.key});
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
                                            aria-label="Сохранить категорию">✓
                                    </button>
                                    <button type="button" onClick={() => setEditingCategoryId(null)}
                                            aria-label="Отменить переименование">×
                                    </button>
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
                                        >✎
                                        </button>
                                        <button
                                            type="button"
                                            title="Удалить категорию"
                                            aria-label={`Удалить категорию ${group.categoryName}`}
                                            onClick={() => deleteCategory({
                                                id: group.categoryId,
                                                name: group.categoryName,
                                            })}
                                        >×
                                        </button>
                                    </div>
                                )}
                        </div>
                        {group.tasks.map((task) => {
                            const isEditing = editingTaskId === task.id;
                            const isDetailsExpanded = expandedTaskIds.includes(task.id);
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
                                        setDraggingItem({type: 'task', id: task.id});
                                        event.dataTransfer.setData('text/plain', `task:${task.id}`);
                                        event.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragEnd={clearDragState}
                                    onDragOver={(event) => {
                                        event.preventDefault();
                                        if (draggingItem?.type === 'task' && draggingItem.id !== task.id) {
                                            updateDragTarget({type: 'task', id: task.id});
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
                                            <button className="timer-button timer-active"
                                                    onClick={() => store.stopTimer()}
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
                                                        images: getTaskImages(task),
                                                        dueDate: task.dueDate || '',
                                                        priority: task.priority,
                                                        categoryId: task.categoryId || '',
                                                        assigneeId: task.assigneeId || task.assignee?.id || '',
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
                                        {!isEditing && (
                                            <button
                                                type="button"
                                                className="task-details-button"
                                                aria-expanded={isDetailsExpanded}
                                                onClick={() => toggleTaskDetails(task.id)}
                                            >
                                                {isDetailsExpanded ? 'Свернуть' : 'Подробнее'}
                                            </button>
                                        )}
                                    </div>
                                    {isEditing ? (
                                        <div className="task-edit-panel">
                      <textarea
                          placeholder="Описание задачи"
                          value={taskDraft.description}
                          onChange={(event) => updateTaskDraft('description', event.target.value)}
                      />
                                            <div className="task-image-editor">
                                                {!!taskDraft.images?.length && (
                                                    <div className="task-image-preview-list">
                                                        {taskDraft.images.map((image, index) => (
                                                            <div className="task-image-preview"
                                                                 key={`${index}-${image.data?.slice(-16)}`}>
                                                                <img src={typeof image === 'string' ? image : image.data}
                                                                     alt={`Изображение задачи ${index + 1}`}/>
                                                                <input
                                                                    className="task-image-name"
                                                                    value={typeof image === 'string' ? `Изображение ${index + 1}` : image.name}
                                                                    maxLength={120}
                                                                    onChange={(event) => setTaskDraft((draft) => ({
                                                                        ...draft,
                                                                        images: draft.images.map((item, imageIndex) =>
                                                                            imageIndex === index
                                                                                ? {
                                                                                    name: event.target.value,
                                                                                    data: typeof item === 'string' ? item : item.data,
                                                                                }
                                                                                : typeof item === 'string'
                                                                                    ? {name: `Изображение ${imageIndex + 1}`, data: item}
                                                                                    : item),
                                                                    }))}
                                                                    aria-label={`Название изображения ${index + 1}`}
                                                                    placeholder="Название изображения"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    title="Удалить изображение"
                                                                    onClick={() => setTaskDraft((draft) => ({
                                                                        ...draft,
                                                                        images: draft.images.filter((_, imageIndex) => imageIndex !== index),
                                                                    }))}
                                                                >×
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                <label
                                                    className={`task-image-upload ${taskDraft.images?.length >= 10 ? 'is-disabled' : ''}`}>
                                                    <input type="file" accept="image/jpeg,image/png,image/webp"
                                                           multiple disabled={taskDraft.images?.length >= 10}
                                                           onChange={handleTaskImages}/>
                                                    <span>＋ Добавить изображения</span>
                                                </label>
                                            </div>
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
                                            <label>Исполнитель
                                                <select value={taskDraft.assigneeId}
                                                        onChange={(event) => updateTaskDraft('assigneeId', event.target.value)}>
                                                    <option value="">Не назначен</option>
                                                    {(store.projects.find((project) => project.id === task.projectId)?.members || [])
                                                        .map((member) => <option value={member.id} key={member.id}>{member.name}</option>)}
                                                </select>
                                            </label>
                                            <button className="primary-button"
                                                    onClick={() => saveTask(task.id)}>Сохранить
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="task-meta">
                                                {task.dueDate && <span
                                                    className="due-date">◷ {new Intl.DateTimeFormat('ru-RU').format(new Date(`${task.dueDate}T00:00:00`))}</span>}
                                                {(task.assignee || task.assigneeId) && <span className="task-assignee">
                                                    Исполнитель: {task.assignee?.name
                                                        || (store.projects.find((project) => project.id === task.projectId)?.members || [])
                                                            .find((member) => member.id === task.assigneeId)?.name
                                                        || 'Пользователь'}
                                                </span>}
                                            </div>
                                            {isDetailsExpanded && (
                                                <div className="task-details">
                                                    {task.description && (
                                                        <div className="task-description-block">
                                                            <strong>Описание</strong>
                                                            <span>{task.description}</span>
                                                        </div>
                                                    )}
                                                    {getTaskImages(task).length > 0 && (
                                                        <div className="task-image">
                                                            {getTaskImages(task).map((image, index) => (
                                                                <button
                                                                    type="button"
                                                                    className="task-image-expand"
                                                                    key={`${index}-${image.data.slice(-16)}`}
                                                                    onClick={() => setExpandedImage({
                                                                        src: image.data,
                                                                        alt: `${image.name} — ${task.title}`,
                                                                    })}
                                                                    title="Открыть изображение"
                                                                >
                                                                    <img src={image.data}
                                                                         alt={`${image.name} — ${task.title}`}/>
                                                                    <span>{image.name}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                    <div className="task-comments">
                                                        <div className="task-comments-heading">
                                                            <strong>Комментарии</strong>
                                                        </div>
                                                        {(task.comments || []).map((comment) => (
                                                            <div className="task-comment" key={comment.id}>
                                                                <strong>{comment.author?.name || 'Пользователь'}</strong>
                                                                <span>{comment.text}</span>
                                                            </div>
                                                        ))}
                                                        <form
                                                            className="task-comment-form"
                                                            onSubmit={async (event) => {
                                                                event.preventDefault();
                                                                const text = (commentDrafts[task.id] || '').trim();
                                                                if (!text) return;
                                                                const created = await store.createComment(task.id, text);
                                                                if (created) setCommentDrafts((drafts) => ({...drafts, [task.id]: ''}));
                                                            }}
                                                        >
                                                            <textarea
                                                                value={commentDrafts[task.id] || ''}
                                                                onChange={(event) => setCommentDrafts((drafts) => ({
                                                                    ...drafts,
                                                                    [task.id]: event.target.value,
                                                                }))}
                                                                placeholder="Написать комментарий..."
                                                                maxLength={5000}
                                                            />
                                                            <button
                                                                type="submit"
                                                                className="primary-button"
                                                                disabled={!(commentDrafts[task.id] || '').trim()}
                                                            >Отправить</button>
                                                        </form>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                ))}
            </div>
            <TaskExpandedImage expandedImage={expandedImage} setExpandedImage={setExpandedImage}/>
        </section>

    )
});