import { Op } from 'sequelize';
import validateService from "../services/validate-service.js";
import HttpError from "../errors/http-error.js";
import { createProjectAccess } from '../services/project-access.js';

const {ensureIntegerId} = validateService;
const validateTask = validateService.validateTask.bind(validateService);
export default class TaskControllers {
    constructor(models, sequelize, sendCommentEmail = null) {
        Object.assign(this, models);
        this.sequelize = sequelize;
        this.access = createProjectAccess(models);
        this.sendCommentEmail = sendCommentEmail;
    }

    getAllTasks = async (req, res) => {
        const where = {};
        if (req.query.projectId !== undefined) where.projectId = ensureIntegerId(req.query.projectId, 'идентификатор проекта');
        if (req.user) {
            const projectFilter = await this.access.projectFilter(req.user);
            const accessibleProjects = await this.Project.findAll({
                attributes: ['id'],
                where: projectFilter,
            });
            where.projectId = {
                ...(where.projectId ? { [Op.eq]: where.projectId } : {}),
                [Op.in]: accessibleProjects.map((project) => project.id),
            };
        }
        const [tasks, timeEntries] = await Promise.all([
            this.Task.findAll({
                where,
                include: [
                    {model: this.Project, as: 'project'},
                    {model: this.Category, as: 'category'},
                    {model: this.User, as: 'assignee', attributes: ['id', 'name', 'email']},
                    {model: this.User, as: 'subscribers', attributes: ['id', 'name', 'email'], through: {attributes: []}},
                    {
                        model: this.TaskComment,
                        as: 'comments',
                        include: [{model: this.User, as: 'author', attributes: ['id', 'name']}],
                        separate: true,
                        order: [['createdAt', 'ASC']],
                    },
                ],
                order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
            }),
            this.TimeEntry.findAll({
                attributes: ['taskId', 'startedAt', 'endedAt'],
                where: {
                    endedAt: {[Op.not]: null},
                    ...(req.user ? { userId: req.user.id } : {}),
                },
            }),
        ]);
        const durationByTask = new Map();
        for (const entry of timeEntries) {
            const durationMs = Math.max(0, new Date(entry.endedAt).getTime() - new Date(entry.startedAt).getTime());
            durationByTask.set(entry.taskId, (durationByTask.get(entry.taskId) || 0) + durationMs);
        }
        res.json(tasks.map((task) => ({
            ...task.toJSON(),
            durationMs: durationByTask.get(task.id) || 0,
        })));
    }

    createTask = async (req, res) => {
        const values = validateTask(req.body);
        if (!values.projectId) throw new HttpError(400, 'Необходимо выбрать проект');
        const project = await this.access.findAccessibleProject(values.projectId, req.user);
        if (req.body.assigneeId !== undefined && req.body.assigneeId !== null) {
            values.assigneeId = ensureIntegerId(req.body.assigneeId, 'идентификатор исполнителя');
            const assignee = await this.User.findByPk(values.assigneeId);
            if (!assignee) throw new HttpError(404, 'Пользователь не найден');
            if (project.ownerId !== values.assigneeId && this.ProjectAccess) {
                const membership = await this.ProjectAccess.findOne({
                    where: { projectId: values.projectId, userId: values.assigneeId, status: 'approved' },
                });
                if (!membership) throw new HttpError(400, 'Исполнитель должен быть участником проекта');
            }
        } else if (req.body.assigneeId === null) {
            values.assigneeId = null;
        }
        if (values.categoryId !== undefined && values.categoryId !== null) {
            const category = await this.Category.findByPk(values.categoryId);
            if (!category || category.projectId !== values.projectId) {
                throw new HttpError(400, 'Категория должна относиться к выбранному проекту');
            }
        }
        const task = await this.Task.create(values);
        res.status(201).json(task);
    }

    orderTasks = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        await this.access.findAccessibleProject(projectId, req.user);
        if (!Array.isArray(req.body?.tasks)) throw new HttpError(400, 'Ожидается список задач');
        const tasksOrder = req.body.tasks.map((item) => {
            if (!item || typeof item !== 'object' || Array.isArray(item)) {
                throw new HttpError(400, 'Некорректная задача в списке порядка');
            }
            if (!Object.hasOwn(item, 'categoryId')) throw new HttpError(400, 'Укажите категорию каждой задачи');
            return {
                id: ensureIntegerId(item.id, 'идентификатор задачи'),
                categoryId: item.categoryId === null
                    ? null
                    : ensureIntegerId(item.categoryId, 'идентификатор категории'),
            };
        });
        if (new Set(tasksOrder.map((item) => item.id)).size !== tasksOrder.length) {
            throw new HttpError(400, 'Задачи не должны повторяться');
        }

        const projectTasks = await this.Task.findAll({where: {projectId}});
        const projectTaskIds = new Set(projectTasks.map((task) => task.id));
        if (projectTasks.length !== tasksOrder.length || tasksOrder.some((item) => !projectTaskIds.has(item.id))) {
            throw new HttpError(400, 'Список задач должен содержать все задачи проекта');
        }
        const categories = await this.Category.findAll({where: {projectId}});
        const projectCategoryIds = new Set(categories.map((category) => category.id));
        if (tasksOrder.some((item) => item.categoryId !== null && !projectCategoryIds.has(item.categoryId))) {
            throw new HttpError(400, 'Категория должна относиться к выбранному проекту');
        }

        const categoryPositions = new Map();
        await this.sequelize.transaction(async (transaction) => {
            await Promise.all(tasksOrder.map((item) => {
                const sortOrder = categoryPositions.get(item.categoryId) || 0;
                categoryPositions.set(item.categoryId, sortOrder + 1);
                return this.Task.update(
                    {categoryId: item.categoryId, sortOrder},
                    {where: {id: item.id, projectId}, transaction},
                );
            }));
        });
        res.status(204).end();
    }

    updateTask = async (req, res) => {
        const task = await this.Task.findByPk(ensureIntegerId(req.params.id, 'идентификатор задачи'));
        if (!task) throw new HttpError(404, 'Задача не найдена');
        const project = await this.access.findAccessibleProject(task.projectId, req.user);
        const updates = validateTask(req.body, true);
        if (Object.hasOwn(req.body, 'assigneeId')) {
            updates.assigneeId = req.body.assigneeId === null
                ? null
                : ensureIntegerId(req.body.assigneeId, 'идентификатор исполнителя');
            if (updates.assigneeId !== null) {
                const assignee = await this.User.findByPk(updates.assigneeId);
                if (!assignee) throw new HttpError(404, 'Пользователь не найден');
                const assigneeProjectId = updates.projectId || task.projectId;
                if (project.ownerId !== updates.assigneeId && this.ProjectAccess) {
                    const membership = await this.ProjectAccess.findOne({
                        where: { projectId: assigneeProjectId, userId: updates.assigneeId, status: 'approved' },
                    });
                    if (!membership) throw new HttpError(400, 'Исполнитель должен быть участником проекта');
                }
            }
        }
        if (!Object.keys(updates).length) throw new HttpError(400, 'Нет данных для обновления');
        if (updates.projectId) await this.access.findAccessibleProject(updates.projectId, req.user);
        const categoryId = updates.categoryId === undefined ? task.categoryId : updates.categoryId;
        if (categoryId !== null && categoryId !== undefined) {
            const category = await this.Category.findByPk(categoryId);
            const projectId = updates.projectId || task.projectId;
            if (!category || category.projectId !== projectId) {
                throw new HttpError(400, 'Категория должна относиться к выбранному проекту');
            }
        }
        await task.update(updates);
        res.json(task);
    }

    deleteTask = async (req, res) => {
        const taskId = ensureIntegerId(req.params.id, 'идентификатор задачи');
        const task = await this.Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        await this.access.findAccessibleProject(task.projectId, req.user);
        const activeEntry = await this.TimeEntry.findOne({ where: { taskId, endedAt: null } });
        if (activeEntry) throw new HttpError(409, 'Сначала остановите таймер задачи');
        await task.destroy();
        res.status(204).end();
    }

    getComments = async (req, res) => {
        const taskId = ensureIntegerId(req.params.id, 'идентификатор задачи');
        const task = await this.Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        await this.access.findAccessibleProject(task.projectId, req.user);
        const comments = await this.TaskComment.findAll({
            where: { taskId },
            include: [{ model: this.User, as: 'author', attributes: ['id', 'name'] }],
            order: [['createdAt', 'ASC']],
        });
        res.json(comments);
    }

    createComment = async (req, res) => {
        const taskId = ensureIntegerId(req.params.id, 'идентификатор задачи');
        const task = await this.Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        await this.access.findAccessibleProject(task.projectId, req.user);
        if (!req.user) throw new HttpError(401, 'Требуется авторизация');
        const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
        if (!text) throw new HttpError(400, 'Введите текст комментария');
        if (text.length > 5000) throw new HttpError(400, 'Комментарий не должен превышать 5000 символов');

        const comment = await this.TaskComment.create({
            taskId,
            authorId: req.user?.id || null,
            text,
        });
        const author = req.user ? await this.User.findByPk(req.user.id) : null;
        const [project, memberships] = await Promise.all([
            this.Project.findByPk(task.projectId),
            this.ProjectAccess
                ? this.ProjectAccess.findAll({
                    where: { projectId: task.projectId, status: 'approved' },
                    include: [{ model: this.User, as: 'user', attributes: ['id', 'name', 'email'] }],
                })
                : [],
        ]);
        let assignee = null;
        if (task.assigneeId) assignee = await this.User.findByPk(task.assigneeId);
        const owner = project?.ownerId ? await this.User.findByPk(project.ownerId) : null;

        const recipients = new Map();
        if (owner && owner.id !== req.user?.id && owner.email) recipients.set(owner.id, owner);
        for (const membership of memberships) {
            const member = membership.user;
            if (member && member.id !== req.user?.id && member.email) recipients.set(member.id, member);
        }
        if (assignee && assignee.id !== req.user?.id && assignee.email) recipients.set(assignee.id, assignee);

        if (this.sendCommentEmail) {
            const taskUrl = `${process.env.APP_URL || 'http://localhost:5173'}#/`;
            await Promise.allSettled([...recipients.values()].map((recipient) => this.sendCommentEmail({
                to: recipient.email,
                recipientName: recipient.name,
                authorName: author?.name || 'Пользователь',
                taskTitle: task.title,
                text,
                taskUrl,
            })));
        }

        const result = await this.TaskComment.findByPk(comment.id, {
            include: [{ model: this.User, as: 'author', attributes: ['id', 'name'] }],
        });
        res.status(201).json(result);
    }

    subscribe = async (req, res) => {
        const taskId = ensureIntegerId(req.params.id, 'идентификатор задачи');
        const task = await this.Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        await this.access.findAccessibleProject(task.projectId, req.user);
        if (!req.user) throw new HttpError(401, 'Требуется авторизация');
        if (typeof task.addSubscriber === 'function') await task.addSubscriber(req.user.id);
        res.status(204).end();
    }

    unsubscribe = async (req, res) => {
        const taskId = ensureIntegerId(req.params.id, 'идентификатор задачи');
        const task = await this.Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        await this.access.findAccessibleProject(task.projectId, req.user);
        if (!req.user) throw new HttpError(401, 'Требуется авторизация');
        if (typeof task.removeSubscriber === 'function') await task.removeSubscriber(req.user.id);
        res.status(204).end();
    }



}