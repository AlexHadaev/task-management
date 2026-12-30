import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../app.js';

const app = createApp({ sequelize: {}, models: {}, authRequired: false });

function createTimerHarness() {
  const project = { id: 1, name: 'Проект', toJSON() { return { id: this.id, name: this.name }; } };
  const task = {
    id: 1,
    projectId: project.id,
    title: 'Задача',
    toJSON() { return { id: this.id, projectId: this.projectId, title: this.title }; },
  };
  const state = {
    id: 1,
    activeEntryId: null,
    async update(values) { Object.assign(this, values); },
  };
  const entries = new Map();
  let nextId = 1;

  const models = {
    Project: { findByPk: async (id) => Number(id) === project.id ? project : null },
    Task: {
      findByPk: async (id) => Number(id) === task.id ? task : null,
      findAll: async () => [task],
    },
    TimerState: { findByPk: async (id) => Number(id) === state.id ? state : null },
    TimeEntry: {
      async create(values) {
        const entry = {
          id: nextId++,
          ...values,
          async update(updates) { Object.assign(this, updates); },
          toJSON() { return { id: this.id, taskId: this.taskId, startedAt: this.startedAt, endedAt: this.endedAt }; },
        };
        entries.set(entry.id, entry);
        return entry;
      },
      findByPk: async (id) => entries.get(Number(id)) || null,
      findAll: async () => [...entries.values()].filter((entry) => entry.endedAt !== null),
    },
  };
  const sequelize = { transaction: async (callback) => callback({ LOCK: { UPDATE: 'UPDATE' } }) };

  return { app: createApp({ sequelize, models, authRequired: false }), state, entries };
}

function createCategoryHarness() {
  const projects = [{ id: 1 }, { id: 2 }];
  const categories = [];
  const tasks = [];
  const models = {
    Project: { findByPk: async (id) => projects.find((project) => project.id === Number(id)) || null },
    Category: {
      findAll: async ({ where } = {}) => where
        ? categories.filter((category) => category.projectId === where.projectId)
        : categories,
      findByPk: async (id) => categories.find((category) => category.id === Number(id)) || null,
      findOne: async ({ where }) => categories.find((category) =>
        category.projectId === where.projectId && category.name === where.name) || null,
      create: async (values) => {
        const category = { id: categories.length + 1, ...values };
        category.update = async (updates) => Object.assign(category, updates);
        categories.push(category);
        return category;
      },
      update: async (values, { where }) => {
        const category = categories.find((item) => item.id === where.id && item.projectId === where.projectId);
        if (category) Object.assign(category, values);
      },
    },
    Task: {
      create: async (values) => {
        const task = {
          id: tasks.length + 1,
          ...values,
          async update(updates) { Object.assign(this, updates); },
        };
        tasks.push(task);
        return task;
      },
      findAll: async ({ where }) => tasks.filter((task) => task.projectId === where.projectId),
      findByPk: async (id) => tasks.find((task) => task.id === Number(id)) || null,
      update: async (values, { where }) => {
        const task = tasks.find((item) => item.id === where.id && item.projectId === where.projectId);
        if (task) Object.assign(task, values);
      },
    },
  };
  const sequelize = { transaction: async (callback) => callback({}) };
  return { app: createApp({ sequelize, models, authRequired: false }), categories, tasks };
}

test('health endpoint confirms API availability without a database connection', async () => {
  const response = await request(app).get('/api/health');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('project creation rejects empty project names', async () => {
  const response = await request(app).post('/api/projects').send({ name: '  ' });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /Название проекта/);
});

test('categories can be created within a project and duplicate names are rejected', async () => {
  const { app: categoryApp, categories } = createCategoryHarness();
  const created = await request(categoryApp).post('/api/projects/1/categories').send({ name: '  Тестирование  ' });

  assert.equal(created.status, 201);
  assert.deepEqual(created.body, { id: 1, projectId: 1, name: 'Тестирование', sortOrder: 0 });
  assert.equal(categories.length, 1);

  const duplicate = await request(categoryApp).post('/api/projects/1/categories').send({ name: 'Тестирование' });
  assert.equal(duplicate.status, 409);

  const otherProject = await request(categoryApp).post('/api/projects/2/categories').send({ name: 'Тестирование' });
  assert.equal(otherProject.status, 201);
});

test('category names can be updated and duplicate names are rejected', async () => {
  const { app: categoryApp, categories } = createCategoryHarness();
  const first = await request(categoryApp).post('/api/projects/1/categories').send({ name: 'Разработка' });
  await request(categoryApp).post('/api/projects/1/categories').send({ name: 'Тестирование' });

  const updated = await request(categoryApp).patch(`/api/categories/${first.body.id}`).send({ name: '  Аналитика  ' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.name, 'Аналитика');
  assert.equal(categories[0].name, 'Аналитика');

  const duplicate = await request(categoryApp).patch(`/api/categories/${first.body.id}`).send({ name: 'Тестирование' });
  assert.equal(duplicate.status, 409);
});

test('tasks accept only categories that belong to their project', async () => {
  const { app: categoryApp, tasks } = createCategoryHarness();
  await request(categoryApp).post('/api/projects/1/categories').send({ name: 'На утверждении' });

  const created = await request(categoryApp).post('/api/tasks').send({
    title: 'Проверить макеты',
    projectId: 1,
    categoryId: 1,
  });
  assert.equal(created.status, 201);
  assert.equal(tasks[0].categoryId, 1);

  await request(categoryApp).post('/api/projects/2/categories').send({ name: 'На проверке' });
  const mismatched = await request(categoryApp).patch('/api/tasks/1').send({ categoryId: 2 });
  assert.equal(mismatched.status, 400);
  const assigned = await request(categoryApp).patch('/api/tasks/1').send({ categoryId: null });
  assert.equal(assigned.status, 200);
  assert.equal(tasks[0].categoryId, null);
  assert.equal(tasks.length, 1);
});

test('category and task order updates persist only within their project', async () => {
  const { app: categoryApp, categories, tasks } = createCategoryHarness();
  const firstCategory = await request(categoryApp).post('/api/projects/1/categories').send({ name: 'Разработка' });
  const secondCategory = await request(categoryApp).post('/api/projects/1/categories').send({ name: 'Тестирование' });
  const otherCategory = await request(categoryApp).post('/api/projects/2/categories').send({ name: 'Другое' });

  const categoryOrder = await request(categoryApp).put('/api/projects/1/categories/order').send({
    categoryIds: [secondCategory.body.id, firstCategory.body.id],
  });
  assert.equal(categoryOrder.status, 204);
  assert.equal(categories.find((category) => category.id === secondCategory.body.id).sortOrder, 0);
  assert.equal(categories.find((category) => category.id === firstCategory.body.id).sortOrder, 1);

  const firstTask = await request(categoryApp).post('/api/tasks').send({ title: 'Задача 1', projectId: 1 });
  const secondTask = await request(categoryApp).post('/api/tasks').send({ title: 'Задача 2', projectId: 1 });
  const taskOrder = await request(categoryApp).put('/api/projects/1/tasks/order').send({
    tasks: [
      { id: secondTask.body.id, categoryId: firstCategory.body.id },
      { id: firstTask.body.id, categoryId: firstCategory.body.id },
    ],
  });
  assert.equal(taskOrder.status, 204);
  assert.equal(tasks.find((task) => task.id === secondTask.body.id).sortOrder, 0);
  assert.equal(tasks.find((task) => task.id === firstTask.body.id).sortOrder, 1);

  const crossProjectCategory = await request(categoryApp).put('/api/projects/1/tasks/order').send({
    tasks: [
      { id: firstTask.body.id, categoryId: otherCategory.body.id },
      { id: secondTask.body.id, categoryId: firstCategory.body.id },
    ],
  });
  assert.equal(crossProjectCategory.status, 400);
});

test('report endpoint rejects invalid or excessively long ranges', async () => {
  const response = await request(app).get('/api/reports').query({
    from: '2025-01-01T00:00:00.000Z',
    to: '2025-03-01T00:00:00.000Z',
  });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /границы периода/);
});

test('timer start and stop persist one active entry and reject a second active timer', async () => {
  const { app: timerApp, state, entries } = createTimerHarness();
  const started = await request(timerApp).post('/api/timer/start').send({ taskId: 1 });

  assert.equal(started.status, 201);
  assert.equal(state.activeEntryId, started.body.id);
  assert.equal((await request(timerApp).get('/api/timer')).body.active.task.title, 'Задача');

  const duplicate = await request(timerApp).post('/api/timer/start').send({ taskId: 1 });
  assert.equal(duplicate.status, 409);

  const stopped = await request(timerApp).post('/api/timer/stop');
  assert.equal(stopped.status, 200);
  assert.ok(stopped.body.endedAt);
  assert.equal(state.activeEntryId, null);
  assert.equal(entries.size, 1);
});

test('task list returns cumulative durations across stopped timer sessions', async () => {
  const { app: timerApp, entries } = createTimerHarness();
  for (let session = 0; session < 2; session += 1) {
    assert.equal((await request(timerApp).post('/api/timer/start').send({ taskId: 1 })).status, 201);
    assert.equal((await request(timerApp).post('/api/timer/stop')).status, 200);
  }

  const expectedDuration = [...entries.values()].reduce((total, entry) =>
    total + new Date(entry.endedAt).getTime() - new Date(entry.startedAt).getTime(), 0);
  const tasks = await request(timerApp).get('/api/tasks');

  assert.equal(tasks.status, 200);
  assert.equal(tasks.body[0].durationMs, expectedDuration);
});

test('timer start rejects a missing task identifier as a client error', async () => {
  const { app: timerApp } = createTimerHarness();
  const response = await request(timerApp).post('/api/timer/start').send({});

  assert.equal(response.status, 400);
});