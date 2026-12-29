import {sequelize} from '../db/db.js';
import { Op } from 'sequelize';
import {defineModels} from '../db/models.js';
import validateService from "../services/validate-service.js";
import HttpError from "../errors/http-error.js";

const {ensureIntegerId, validateTask} = validateService;
const {Project, Category, Task, TimeEntry, TimerState} = defineModels(sequelize);
class TaskControllers {
    getAllTasks = async (req, res) => {
        const where = {};
        if (req.query.projectId !== undefined) where.projectId = ensureIntegerId(req.query.projectId, 'идентификатор проекта');
        const [tasks, timeEntries] = await Promise.all([
            Task.findAll({
                where,
                include: [{model: Project, as: 'project'}, {model: Category, as: 'category'}],
                order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
            }),
            TimeEntry.findAll({
                attributes: ['taskId', 'startedAt', 'endedAt'],
                where: {endedAt: {[Op.not]: null}},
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
        if (!await Project.findByPk(values.projectId)) throw new HttpError(404, 'Проект не найден');
        if (values.categoryId !== undefined && values.categoryId !== null) {
            const category = await Category.findByPk(values.categoryId);
            if (!category || category.projectId !== values.projectId) {
                throw new HttpError(400, 'Категория должна относиться к выбранному проекту');
            }
        }
        const task = await Task.create(values);
        res.status(201).json(task);
    }

    orderTasks = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        if (!await Project.findByPk(projectId)) throw new HttpError(404, 'Проект не найден');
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

        const projectTasks = await Task.findAll({where: {projectId}});
        const projectTaskIds = new Set(projectTasks.map((task) => task.id));
        if (projectTasks.length !== tasksOrder.length || tasksOrder.some((item) => !projectTaskIds.has(item.id))) {
            throw new HttpError(400, 'Список задач должен содержать все задачи проекта');
        }
        const categories = await Category.findAll({where: {projectId}});
        const projectCategoryIds = new Set(categories.map((category) => category.id));
        if (tasksOrder.some((item) => item.categoryId !== null && !projectCategoryIds.has(item.categoryId))) {
            throw new HttpError(400, 'Категория должна относиться к выбранному проекту');
        }

        const categoryPositions = new Map();
        await sequelize.transaction(async (transaction) => {
            await Promise.all(tasksOrder.map((item) => {
                const sortOrder = categoryPositions.get(item.categoryId) || 0;
                categoryPositions.set(item.categoryId, sortOrder + 1);
                return Task.update(
                    {categoryId: item.categoryId, sortOrder},
                    {where: {id: item.id, projectId}, transaction},
                );
            }));
        });
        res.status(204).end();
    }

    updateTask = async (req, res) => {
        const task = await Task.findByPk(ensureIntegerId(req.params.id, 'идентификатор задачи'));
        if (!task) throw new HttpError(404, 'Задача не найдена');
        const updates = validateTask(req.body, true);
        if (!Object.keys(updates).length) throw new HttpError(400, 'Нет данных для обновления');
        if (updates.projectId && !await Project.findByPk(updates.projectId)) throw new HttpError(404, 'Проект не найден');
        const categoryId = updates.categoryId === undefined ? task.categoryId : updates.categoryId;
        if (categoryId !== null && categoryId !== undefined) {
            const category = await Category.findByPk(categoryId);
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
        const task = await Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        const active = await TimerState.findByPk(1);
        if (active?.activeEntryId) {
            const activeEntry = await TimeEntry.findByPk(active.activeEntryId);
            if (activeEntry?.taskId === taskId) throw new HttpError(409, 'Сначала остановите таймер задачи');
        }
        await task.destroy();
        res.status(204).end();
    }



}

export default new TaskControllers();