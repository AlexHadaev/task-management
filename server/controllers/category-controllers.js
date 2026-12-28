import {sequelize} from '../db/db.js';
import {defineModels} from '../db/models.js';

const {Project, Category, Task, TimeEntry, TimerState} = defineModels(sequelize);

class CategoryControllers {
    getAllCategories = async (req, res) => {
        const categories = await Category.findAll({
            order: [['projectId', 'ASC'], ['sortOrder', 'ASC'], ['createdAt', 'ASC']],
        });
        res.json(categories);
    }

    createCategory = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        const project = await Project.findByPk(projectId);
        if (!project) throw new HttpError(404, 'Проект не найден');
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)
            || typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 80) {
            throw new HttpError(400, 'Название категории должно содержать от 1 до 80 символов');
        }
        const name = req.body.name.trim();
        if (await Category.findOne({where: {projectId, name}})) {
            throw new HttpError(409, 'В этом проекте уже есть такая категория');
        }
        const projectCategories = await Category.findAll({
            where: {projectId},
            order: [['sortOrder', 'DESC']],
        });
        const category = await Category.create({
            projectId,
            name,
            sortOrder: (projectCategories[0]?.sortOrder ?? -1) + 1,
        });
        res.status(201).json(category);
    }

    orderCategories = async (req, res) => {
        const projectId = ensureIntegerId(req.params.projectId, 'идентификатор проекта');
        if (!await Project.findByPk(projectId)) throw new HttpError(404, 'Проект не найден');
        if (!Array.isArray(req.body?.categoryIds)) throw new HttpError(400, 'Ожидается список категорий');
        const categoryIds = req.body.categoryIds.map((id) => ensureIntegerId(id, 'идентификатор категории'));
        if (new Set(categoryIds).size !== categoryIds.length) throw new HttpError(400, 'Категории не должны повторяться');
        const categories = await Category.findAll({where: {projectId}});
        const projectCategoryIds = new Set(categories.map((category) => category.id));
        if (categories.length !== categoryIds.length || categoryIds.some((id) => !projectCategoryIds.has(id))) {
            throw new HttpError(400, 'Список категорий должен содержать все категории проекта');
        }
        await sequelize.transaction(async (transaction) => {
            await Promise.all(categoryIds.map((id, sortOrder) => Category.update(
                {sortOrder},
                {where: {id, projectId}, transaction},
            )));
        });
        res.status(204).end();
    }

    updateCategory = async (req, res) => {
        const category = await Category.findByPk(ensureIntegerId(req.params.id, 'идентификатор категории'));
        if (!category) throw new HttpError(404, 'Категория не найдена');
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)
            || typeof req.body.name !== 'string' || !req.body.name.trim() || req.body.name.trim().length > 80) {
            throw new HttpError(400, 'Название категории должно содержать от 1 до 80 символов');
        }
        const name = req.body.name.trim();
        const duplicate = await Category.findOne({where: {projectId: category.projectId, name}});
        if (duplicate && duplicate.id !== category.id) {
            throw new HttpError(409, 'В этом проекте уже есть такая категория');
        }
        await category.update({name});
        res.json(category);
    }

    deleteCategory = async (req, res) => {
        const category = await Category.findByPk(ensureIntegerId(req.params.id, 'идентификатор категории'));
        if (!category) throw new HttpError(404, 'Категория не найдена');
        await category.destroy();
        res.status(204).end();
    }

}

export default new CategoryControllers();