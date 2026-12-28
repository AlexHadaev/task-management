import {sequelize} from '../db/db.js';
import {defineModels} from '../db/models.js';
import validateService from '../services/validate-service.js';

const {Project, Task, TimeEntry, TimerState} = defineModels(sequelize);
const {ensureIntegerId, validateProject} = validateService;

class ProjectControllers {
    static getAllProjects = async (req, res) => {
        const projects = await Project.findAll({order: [['createdAt', 'ASC']]});
        res.json(projects);
    }

    static createProject = async (req, res) => {
        const values = validateProject(req.body);
        const project = await Project.create(values);
        res.status(201).json(project);
    }

    static updateProject = async (req, res) => {
        const project = await Project.findByPk(ensureIntegerId(req.params.id, 'идентификатор проекта'));
        if (!project) throw new HttpError(404, 'Проект не найден');
        const updates = validateProject(req.body, true);
        if (!Object.keys(updates).length) throw new HttpError(400, 'Нет данных для обновления');
        await project.update(updates);
        res.json(project);
    }

    static deleteProject = async (req, res) => {
        const projectId = ensureIntegerId(req.params.id, 'идентификатор проекта');
        const project = await Project.findByPk(projectId);
        if (!project) throw new HttpError(404, 'Проект не найден');
        const active = await TimerState.findByPk(1);
        if (active?.activeEntryId) {
            const activeEntry = await TimeEntry.findByPk(active.activeEntryId);
            if (activeEntry) {
                const activeTask = await Task.findByPk(activeEntry.taskId);
                if (activeTask?.projectId === projectId) throw new HttpError(409, 'Сначала остановите таймер проекта');
            }
        }
        await project.destroy();
        res.status(204).end();
    }
}

export default ProjectControllers;