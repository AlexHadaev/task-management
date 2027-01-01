import HttpError from "../errors/http-error.js";
import express from "express";

const taskStatuses = new Set(['todo', 'in_progress', 'done']);
const taskPriorities = new Set(['low', 'medium', 'high']);

class ValidateService {
    validateCredentials(body, registration = false) {
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
            throw new HttpError(400, 'Ожидаются данные аккаунта');
        }

        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
        if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new HttpError(400, 'Укажите корректный адрес электронной почты');
        }
        if (typeof body.password !== 'string'
            || body.password.length < 8
            || Buffer.byteLength(body.password, 'utf8') > 72) {
            throw new HttpError(400, 'Пароль должен содержать не менее 8 символов и не более 72 байт');
        }

        let name;
        if (registration) {
            name = typeof body.name === 'string' ? body.name.trim() : '';
            if (!name || name.length > 80) {
                throw new HttpError(400, 'Имя должно содержать от 1 до 80 символов');
            }
        }

        return { name, email, password: body.password };
    }

    ensureIntegerId(value, label) {
        const id = Number(value);
        if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, `Некорректный ${label}`);
        return id;
    }

    isValidDateOnly(value) {
        if (value === null) return true;
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    }

    validateProject(body, partial = false) {
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Ожидается объект проекта');
        const result = {};
        if (!partial || Object.hasOwn(body, 'name')) {
            if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120) {
                throw new HttpError(400, 'Название проекта должно содержать от 1 до 120 символов');
            }
            result.name = body.name.trim();
        }
        if (Object.hasOwn(body, 'description')) {
            if (typeof body.description !== 'string' || body.description.length > 2000) {
                throw new HttpError(400, 'Описание проекта не должно превышать 2000 символов');
            }
            result.description = body.description.trim();
        }
        if (Object.hasOwn(body, 'color')) {
            if (typeof body.color !== 'string' || !/^#[\da-fA-F]{6}$/.test(body.color)) {
                throw new HttpError(400, 'Цвет проекта должен быть в формате #RRGGBB');
            }
            result.color = body.color;
        }
        return result;
    }

    validateTask(body, partial = false) {
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Ожидается объект задачи');
        const result = {};
        if (!partial || Object.hasOwn(body, 'title')) {
            if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 200) {
                throw new HttpError(400, 'Название задачи должно содержать от 1 до 200 символов');
            }
            result.title = body.title.trim();
        }
        if (Object.hasOwn(body, 'description')) {
            if (typeof body.description !== 'string' || body.description.length > 10000) {
                throw new HttpError(400, 'Описание задачи не должно превышать 10000 символов');
            }
            result.description = body.description.trim();
        }
        if (Object.hasOwn(body, 'imageData')) {
            if (body.imageData === null) {
                result.imageData = null;
            } else {
                let images = body.imageData;
                if (typeof body.imageData === 'string') {
                    if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(body.imageData)) {
                        images = [body.imageData];
                    } else {
                        try {
                            images = JSON.parse(body.imageData);
                        } catch {
                            throw new HttpError(400, 'Некорректный формат изображений задачи');
                        }
                    }
                }
                if (!Array.isArray(images) || images.length > 10) {
                    throw new HttpError(400, 'К задаче можно прикрепить не более 10 изображений');
                }
                const normalizedImages = images.map((image, index) => {
                    if (typeof image === 'string') {
                        return {name: `Изображение ${index + 1}`, data: image};
                    }
                    if (!image || typeof image !== 'object') return null;
                    const name = typeof image.name === 'string' ? image.name.trim() : '';
                    return {
                        name: name.slice(0, 120) || `Изображение ${index + 1}`,
                        data: typeof image.data === 'string' ? image.data : '',
                    };
                });
                if (normalizedImages.some((image) =>
                    !image
                    || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image.data)
                    || image.data.length > 900000
                )) {
                    throw new HttpError(400, 'Изображение должно быть в формате JPEG, PNG или WebP и не превышать 600 КБ');
                }
                result.imageData = JSON.stringify(normalizedImages);
            }
        }
        if (Object.hasOwn(body, 'status')) {
            if (!taskStatuses.has(body.status)) throw new HttpError(400, 'Некорректный статус задачи');
            result.status = body.status;
        }
        if (Object.hasOwn(body, 'priority')) {
            if (!taskPriorities.has(body.priority)) throw new HttpError(400, 'Некорректный приоритет задачи');
            result.priority = body.priority;
        }
        if (Object.hasOwn(body, 'dueDate')) {
            if (!this.isValidDateOnly(body.dueDate)) throw new HttpError(400, 'Дата выполнения должна быть в формате ГГГГ-ММ-ДД');
            result.dueDate = body.dueDate;
        }
        if (Object.hasOwn(body, 'projectId')) {
            result.projectId = this.ensureIntegerId(body.projectId, 'идентификатор проекта');
        }
        if (Object.hasOwn(body, 'categoryId')) {
            result.categoryId = body.categoryId === null
                ? null
                : this.ensureIntegerId(body.categoryId, 'идентификатор категории');
        }
        return result;
    }


}

export default new ValidateService();