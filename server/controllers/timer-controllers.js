import { Op } from 'sequelize';
import validateService from '../services/validate-service.js';
import { calculateReport, parseReportRange } from '../services/reporting.js';
import { createProjectAccess } from '../services/project-access.js';
import HttpError from '../errors/http-error.js';

const { ensureIntegerId } = validateService;

export default class TimerControllers {
  constructor(models, sequelize) {
    Object.assign(this, models);
    this.sequelize = sequelize;
    this.access = createProjectAccess(models);
  }

  getTimerState = async (req, res) => {
    const state = req.user
      ? await this.TimerState.findOrCreate({
        where: { userId: req.user.id },
        defaults: { id: req.user.id, activeEntryId: null },
      }).then(([value]) => value)
      : await this.TimerState.findByPk(1);
    if (!state?.activeEntryId) return res.json({ active: null });
    const entry = await this.TimeEntry.findByPk(state.activeEntryId);
    if (!entry || (req.user && entry.userId !== req.user.id)) return res.json({ active: null });
    const task = await this.Task.findByPk(entry.taskId);
    const project = task ? await this.Project.findByPk(task.projectId) : null;
    res.json({ active: { ...entry.toJSON(), task: task ? { ...task.toJSON(), project } : null } });
  }

  startTimer = async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      throw new HttpError(400, 'Ожидается объект запуска таймера');
    }
    const taskId = ensureIntegerId(req.body.taskId, 'идентификатор задачи');
    const task = await this.Task.findByPk(taskId);
    if (!task) throw new HttpError(404, 'Задача не найдена');
    await this.access.findAccessibleProject(task.projectId, req.user);
    const userId = req.user?.id;
    const active = await this.sequelize.transaction(async (transaction) => {
      const state = userId
        ? (await this.TimerState.findOrCreate({
          where: { userId },
          defaults: { id: userId, activeEntryId: null },
          transaction,
          lock: transaction.LOCK.UPDATE,
        }))[0]
        : await this.TimerState.findByPk(1, { transaction, lock: transaction.LOCK.UPDATE });
      if (!state) throw new HttpError(503, 'Состояние таймера ещё не инициализировано');
      if (state.activeEntryId) throw new HttpError(409, 'Сначала остановите текущий таймер');
      const entry = await this.TimeEntry.create({
        taskId,
        userId: userId ?? null,
        startedAt: new Date(),
        endedAt: null,
      }, { transaction });
      await state.update({ activeEntryId: entry.id }, { transaction });
      return entry;
    });
    res.status(201).json(active);
  }

  stopTimer = async (req, res) => {
    const userId = req.user?.id;
    const entry = await this.sequelize.transaction(async (transaction) => {
      const state = userId
        ? await this.TimerState.findOne({ where: { userId }, transaction, lock: transaction.LOCK.UPDATE })
        : await this.TimerState.findByPk(1, { transaction, lock: transaction.LOCK.UPDATE });
      if (!state?.activeEntryId) throw new HttpError(409, 'Нет запущенного таймера');
      const activeEntry = await this.TimeEntry.findByPk(state.activeEntryId, { transaction });
      if (!activeEntry || (userId && activeEntry.userId !== userId)) {
        await state.update({ activeEntryId: null }, { transaction });
        throw new HttpError(409, 'Активная запись времени не найдена');
      }
      await activeEntry.update({ endedAt: new Date() }, { transaction });
      await state.update({ activeEntryId: null }, { transaction });
      return activeEntry;
    });
    res.json(entry);
  }

  reportTimer = async (req, res) => {
    const range = parseReportRange(req.query.from, req.query.to);
    if (!range) throw new HttpError(400, 'Укажите корректные границы периода (не более 32 дней)');
    const projectFilter = await this.access.projectFilter(req.user);
    const projects = await this.Project.findAll({ attributes: ['id'], where: projectFilter });
    const tasks = await this.Task.findAll({
      attributes: ['id'],
      where: { projectId: { [Op.in]: projects.map((project) => project.id) } },
    });
    const entryFilter = {
      taskId: { [Op.in]: tasks.map((task) => task.id) },
      startedAt: { [Op.lt]: range.to },
      [Op.or]: [{ endedAt: null }, { endedAt: { [Op.gt]: range.from } }],
    };
    if (req.query.userId !== undefined) {
      if (!req.user) throw new HttpError(401, 'Требуется авторизация');
      const userId = ensureIntegerId(req.query.userId, 'идентификатор пользователя');
      if (req.user.role !== 'admin' && userId !== req.user.id) {
        throw new HttpError(403, 'Нельзя просматривать статистику другого пользователя');
      }
      entryFilter.userId = userId;
    } else if (req.user && req.query.scope !== 'all') {
      entryFilter.userId = req.user.id;
    }
    const entries = await this.TimeEntry.findAll({
      where: entryFilter,
      include: [
        { model: this.User, as: 'user', attributes: ['id', 'name'] },
        {
          model: this.Task,
          as: 'task',
          include: [{ model: this.Project, as: 'project' }],
        },
      ],
      order: [['startedAt', 'ASC']],
    });
    res.json(calculateReport(entries, range.from, range.to));
  }
}
