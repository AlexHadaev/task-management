import {sequelize} from '../db/db.js';
import { Op } from 'sequelize';
import {defineModels} from '../db/models.js';
import {calculateReport, parseReportRange} from '../services/reporting.js';
import validateService from '../services/validate-service.js';
const {Project, Task, TimeEntry, TimerState} = defineModels(sequelize);
const {ensureIntegerId} = validateService;

class TimerControllers {
    getTimerState = async (req, res) => {
        const state = await TimerState.findByPk(1);
        if (!state?.activeEntryId) return res.json({active: null});
        const entry = await TimeEntry.findByPk(state.activeEntryId);
        if (!entry) return res.json({active: null});
        const task = await Task.findByPk(entry.taskId);
        const project = task ? await Project.findByPk(task.projectId) : null;
        res.json({active: {...entry.toJSON(), task: task ? {...task.toJSON(), project} : null}});
    }

    startTimer = async (req, res) => {
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            throw new HttpError(400, 'Ожидается объект запуска таймера');
        }
        const taskId = ensureIntegerId(req.body.taskId, 'идентификатор задачи');
        const task = await Task.findByPk(taskId);
        if (!task) throw new HttpError(404, 'Задача не найдена');
        const active = await sequelize.transaction(async (transaction) => {
            const state = await TimerState.findByPk(1, {transaction, lock: transaction.LOCK.UPDATE});
            if (!state) throw new HttpError(503, 'Состояние таймера ещё не инициализировано');
            if (state.activeEntryId) throw new HttpError(409, 'Сначала остановите текущий таймер');
            const entry = await TimeEntry.create({taskId, startedAt: new Date(), endedAt: null}, {transaction});
            await state.update({activeEntryId: entry.id}, {transaction});
            return entry;
        });
        res.status(201).json(active);
    }

    stopTimer = async (req, res) => {
        const entry = await sequelize.transaction(async (transaction) => {
            const state = await TimerState.findByPk(1, {transaction, lock: transaction.LOCK.UPDATE});
            if (!state?.activeEntryId) throw new HttpError(409, 'Нет запущенного таймера');
            const activeEntry = await TimeEntry.findByPk(state.activeEntryId, {transaction});
            if (!activeEntry) {
                await state.update({activeEntryId: null}, {transaction});
                throw new HttpError(409, 'Активная запись времени не найдена');
            }
            await activeEntry.update({endedAt: new Date()}, {transaction});
            await state.update({activeEntryId: null}, {transaction});
            return activeEntry;
        });
        res.json(entry);
    }

    reportTimer = async (req, res) => {
        const range = parseReportRange(req.query.from, req.query.to);
        if (!range) throw new HttpError(400, 'Укажите корректные границы периода (не более 32 дней)');
        const entries = await TimeEntry.findAll({
            where: {
                startedAt: {[Op.lt]: range.to},
                [Op.or]: [{endedAt: null}, {endedAt: {[Op.gt]: range.from}}],
            },
            include: [{
                model: Task,
                as: 'task',
                include: [{model: Project, as: 'project'}],
            }],
            order: [['startedAt', 'ASC']],
        });
        res.json(calculateReport(entries, range.from, range.to));
    }
}

export default new TimerControllers();