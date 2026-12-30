import { createProjectAccess } from '../services/project-access.js';
import validateService from '../services/validate-service.js';
import HttpError from '../errors/http-error.js';
const { ensureIntegerId } = validateService;

export default class CategoryControllers {
    constructor(models, sequelize) {
        Object.assign(this, models);
        this.sequelize = sequelize;
        this.access = createProjectAccess(models);
    }

    getAllCategories = async (req, res) => {
        const categories = await this.Category.findAll({
            order: [['projectId', 'ASC'], ['sortOrder', 'ASC'], ['createdAt', 'ASC']],
        });
        const accessible = [];
        for (const category of categories) {
            try {
                await this.access.findAccessibleProject(category.projectId, req.user);
                accessible.push(category);
            } catch (error) {
                if (error.status !== 403 && error.status !== 404) throw error;
            }
        }
        res.json(accessible);
    }

    createCategory = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        await this.access.findAccessibleProject(projectId, req.user);
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)
            || typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 80) {
            throw new HttpError(400, 'Название категории должно содержать от 1 до 80 символов');
        }
        const name = req.body.name.trim();
        if (await this.Category.findOne({where: {projectId, name}})) {
            throw new HttpError(409, 'В этом проекте уже есть такая категория');
        }
        const projectCategories = await this.Category.findAll({
            where: {projectId},
            order: [['sortOrder', 'DESC']],
        });
        const category = await this.Category.create({
            projectId,
            name,
            sortOrder: (projectCategories[0]?.sortOrder ?? -1) + 1,
        });
        res.status(201).json(category);
    }

    orderCategories = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        await this.access.findAccessibleProject(projectId, req.user);
        if (!Array.isArray(req.body?.categoryIds)) throw new HttpError(400, 'Ожидается список категорий');
        const categoryIds = req.body.categoryIds.map((id) => ensureIntegerId(id, 'идентификатор категории'));
        if (new Set(categoryIds).size !== categoryIds.length) throw new HttpError(400, 'Категории не должны повторяться');
        const categories = await this.Category.findAll({where: {projectId}});
        const projectCategoryIds = new Set(categories.map((category) => category.id));
        if (categories.length !== categoryIds.length || categoryIds.some((id) => !projectCategoryIds.has(id))) {
            throw new HttpError(400, 'Список категорий должен содержать все категории проекта');
        }
        await this.sequelize.transaction(async (transaction) => {
            await Promise.all(categoryIds.map((id, sortOrder) => this.Category.update(
                {sortOrder},
                {where: {id, projectId}, transaction},
            )));
        });
        res.status(204).end();
    }

    updateCategory = async (req, res) => {
        const category = await this.Category.findByPk(ensureIntegerId(req.params.id, 'идентификатор категории'));
        if (!category) throw new HttpError(404, 'Категория не найдена');
        await this.access.findAccessibleProject(category.projectId, req.user);
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)
            || typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 80) {
            throw new HttpError(400, 'Название категории должно содержать от 1 до 80 символов');
        }
        const name = req.body.name.trim();
        const duplicate = await this.Category.findOne({where: {projectId: category.projectId, name}});
        if (duplicate && duplicate.id !== category.id) {
            throw new HttpError(409, 'В этом проекте уже есть такая категория');
        }
        await category.update({name});
        res.json(category);
    }

    deleteCategory = async (req, res) => {
        const category = await this.Category.findByPk(ensureIntegerId(req.params.id, 'идентификатор категории'));
        if (!category) throw new HttpError(404, 'Категория не найдена');
        await this.access.findAccessibleProject(category.projectId, req.user);
        await category.destroy();
        res.status(204).end();
    }

}
