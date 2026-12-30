import { Op } from 'sequelize';
import validateService from '../services/validate-service.js';
import { createProjectAccess } from '../services/project-access.js';
import HttpError from '../errors/http-error.js';

const { ensureIntegerId, validateProject } = validateService;

export default class ProjectControllers {
  constructor(models, sequelize) {
    Object.assign(this, models);
    this.access = createProjectAccess(models);
  }

  getAllProjects = async (req, res) => {
    const projects = await this.Project.findAll({
      where: await this.access.projectFilter(req.user),
      include: [{
        model: this.User,
        as: 'members',
        attributes: ['id', 'name'],
        through: { attributes: [], where: { status: 'approved' } },
      }, {
        model: this.User,
        as: 'owner',
        attributes: ['id', 'name'],
      }],
      order: [['createdAt', 'ASC']],
    });
    res.json(projects.map((project) => {
      const data = project.toJSON();
      const members = data.members || [];
      if (data.owner && !members.some((member) => member.id === data.owner.id)) members.unshift(data.owner);
      return {
        ...data,
        members,
        isOwner: !req.user || project.ownerId === req.user.id,
      };
    }));
  }

  createProject = async (req, res) => {
    const values = validateProject(req.body);
    if (req.user) values.ownerId = req.user.id;
    const project = await this.Project.create(values);
    res.status(201).json({ ...project.toJSON(), isOwner: true });
  }

  updateProject = async (req, res) => {
    const project = await this.Project.findByPk(ensureIntegerId(req.params.id, 'идентификатор проекта'));
    if (!project) throw new HttpError(404, 'Проект не найден');
    if (req.user && project.ownerId !== req.user.id) throw new HttpError(403, 'Изменять проект может только его владелец');
    const updates = validateProject(req.body, true);
    if (!Object.keys(updates).length) throw new HttpError(400, 'Нет данных для обновления');
    await project.update(updates);
    res.json({ ...project.toJSON(), isOwner: true });
  }

  deleteProject = async (req, res) => {
    const projectId = ensureIntegerId(req.params.id, 'идентификатор проекта');
    const project = await this.Project.findByPk(projectId);
    if (!project) throw new HttpError(404, 'Проект не найден');
    if (req.user && project.ownerId !== req.user.id) throw new HttpError(403, 'Удалять проект может только его владелец');
    const tasks = await this.Task.findAll({ attributes: ['id'], where: { projectId } });
    const activeEntry = await this.TimeEntry.findOne({
      where: { taskId: { [Op.in]: tasks.map((task) => task.id) }, endedAt: null },
    });
    if (activeEntry) throw new HttpError(409, 'Сначала остановите таймер проекта');
    await project.destroy();
    res.status(204).end();
  }
}
