import { makeAutoObservable, runInAction } from 'mobx';
import { api, getErrorMessage } from '../api/api.js';

export class TaskStore {
  projects = [];
  categories = [];
  tasks = [];
  activeTimer = null;
  report = null;
  reportRange = null;
  reportScope = null;
  reportUserId = null;
  reportRequestId = 0;
  error = '';
  loading = false;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  clearError() {
    this.error = '';
  }

  async runRequest(request) {
    this.error = '';
    try {
      return await request();
    } catch (error) {
      runInAction(() => { this.error = getErrorMessage(error); });
      return null;
    }
  }

  async loadWorkspace() {
    this.loading = true;
    try {
      const [projectsResult, categoriesResult, tasksResult, timerResult] = await Promise.allSettled([
        api.get('/projects'),
        api.get('/categories'),
        api.get('/tasks'),
        api.get('/timer'),
      ]);

      const failures = [projectsResult, categoriesResult, tasksResult, timerResult]
        .filter((result) => result.status === 'rejected')
        .map((result) => result.reason);

      runInAction(() => {
        if (projectsResult.status === 'fulfilled') this.projects = projectsResult.value.data;
        if (categoriesResult.status === 'fulfilled') this.categories = categoriesResult.value.data;
        if (tasksResult.status === 'fulfilled') this.tasks = tasksResult.value.data;
        if (timerResult.status === 'fulfilled') this.activeTimer = timerResult.value.data.active;
        if (failures.length) this.error = getErrorMessage(failures[0]);
      });
    } catch (error) {
      runInAction(() => { this.error = getErrorMessage(error); });
    } finally {
      runInAction(() => { this.loading = false; });
    }
  }

  async createProject(values) {
    return this.runRequest(async () => {
      const { data } = await api.post('/projects', values);
      runInAction(() => { this.projects.push(data); });
      return data;
    });
  }

  async updateProject(id, values) {
    return this.runRequest(async () => {
      const { data } = await api.patch(`/projects/${id}`, values);
      runInAction(() => {
        this.projects = this.projects.map((project) => project.id === id ? { ...project, ...data } : project);
        this.tasks = this.tasks.map((task) => task.projectId === id
          ? { ...task, project: { ...task.project, ...data } }
          : task);
      });
      return data;
    });
  }

  async deleteProject(id) {
    return this.runRequest(async () => {
      await api.delete(`/projects/${id}`);
      runInAction(() => {
        this.projects = this.projects.filter((project) => project.id !== id);
        this.categories = this.categories.filter((category) => category.projectId !== id);
        this.tasks = this.tasks.filter((task) => task.projectId !== id);
      });
      return true;
    });
  }

  async createCategory(projectId, name) {
    return this.runRequest(async () => {
      const { data } = await api.post(`/projects/${projectId}/categories`, { name });
      runInAction(() => { this.categories.push(data); });
      return data;
    });
  }

  async updateCategory(id, values) {
    return this.runRequest(async () => {
      const { data } = await api.patch(`/categories/${id}`, values);
      runInAction(() => {
        this.categories = this.categories.map((category) => category.id === id ? data : category);
      });
      return data;
    });
  }

  async deleteCategory(id) {
    return this.runRequest(async () => {
      await api.delete(`/categories/${id}`);
      runInAction(() => {
        this.categories = this.categories.filter((category) => category.id !== id);
        this.tasks = this.tasks.map((task) => task.categoryId === id
          ? { ...task, categoryId: null, category: null }
          : task);
      });
      return true;
    });
  }

  async reorderProjectCategories(projectId, categoryIds) {
    const previous = this.categories;
    const sortOrderById = new Map(categoryIds.map((id, sortOrder) => [id, sortOrder]));
    this.categories = this.categories.map((category) => category.projectId === projectId
      ? { ...category, sortOrder: sortOrderById.get(category.id) }
      : category);
    const saved = await this.runRequest(async () => {
      await api.put(`/projects/${projectId}/categories/order`, { categoryIds });
      return true;
    });
    if (!saved) runInAction(() => { this.categories = previous; });
    return saved;
  }

  async reorderProjectTasks(projectId, taskOrders) {
    const previous = this.tasks;
    const categoryPositions = new Map();
    const orderById = new Map(taskOrders.map((item) => {
      const sortOrder = categoryPositions.get(item.categoryId) || 0;
      categoryPositions.set(item.categoryId, sortOrder + 1);
      return [item.id, { ...item, sortOrder }];
    }));
    this.tasks = this.tasks.map((task) => {
      if (task.projectId !== projectId) return task;
      const order = orderById.get(task.id);
      if (!order) return task;
      return {
        ...task,
        categoryId: order.categoryId,
        category: this.categories.find((category) => category.id === order.categoryId) || null,
        sortOrder: order.sortOrder,
      };
    });
    const saved = await this.runRequest(async () => {
      await api.put(`/projects/${projectId}/tasks/order`, { tasks: taskOrders });
      return true;
    });
    if (!saved) runInAction(() => { this.tasks = previous; });
    return saved;
  }

  async createTask(values) {
    return this.runRequest(async () => {
      const { data } = await api.post('/tasks', values);
      const task = { ...data, category: this.categories.find((category) => category.id === data.categoryId) || null };
      runInAction(() => { this.tasks.unshift(task); });
      return task;
    });
  }

  async updateTask(id, values) {
    return this.runRequest(async () => {
      const { data } = await api.patch(`/tasks/${id}`, values);
      const task = {
        ...data,
        category: this.categories.find((category) => category.id === data.categoryId) || null,
      };
      runInAction(() => { this.tasks = this.tasks.map((current) => current.id === id ? { ...current, ...task } : current); });
      return task;
    });
  }

  async deleteTask(id) {
    return this.runRequest(async () => {
      await api.delete(`/tasks/${id}`);
      runInAction(() => { this.tasks = this.tasks.filter((task) => task.id !== id); });
      return true;
    });
  }

  async loadComments(taskId) {
    return this.runRequest(async () => {
      const { data } = await api.get(`/tasks/${taskId}/comments`);
      runInAction(() => {
        this.tasks = this.tasks.map((task) => task.id === taskId ? { ...task, comments: data } : task);
      });
      return data;
    });
  }

  async createComment(taskId, text) {
    return this.runRequest(async () => {
      const { data } = await api.post(`/tasks/${taskId}/comments`, { text });
      runInAction(() => {
        this.tasks = this.tasks.map((task) => task.id === taskId
          ? { ...task, comments: [...(task.comments || []), data] }
          : task);
      });
      return data;
    });
  }

  async subscribeTask(taskId) {
    return this.runRequest(async () => {
      await api.post(`/tasks/${taskId}/subscribers/me`);
      await this.loadTasks();
      return true;
    });
  }

  async unsubscribeTask(taskId) {
    return this.runRequest(async () => {
      await api.delete(`/tasks/${taskId}/subscribers/me`);
      await this.loadTasks();
      return true;
    });
  }

  async loadTimer() {
    const { data } = await api.get('/timer');
    runInAction(() => { this.activeTimer = data.active; });
  }

  async loadTasks() {
    const { data } = await api.get('/tasks');
    runInAction(() => { this.tasks = data; });
  }

  async startTimer(taskId) {
    return this.runRequest(async () => {
      await api.post('/timer/start', { taskId });
      await this.loadTimer();
      if (this.reportRange) {
        await this.loadReport(this.reportRange.from, this.reportRange.to, this.reportRange.scope, this.reportRange.userId);
      }
    });
  }

  async stopTimer() {
    return this.runRequest(async () => {
      const { data: entry } = await api.post('/timer/stop');
      const elapsedMs = Math.max(0, new Date(entry.endedAt).getTime() - new Date(entry.startedAt).getTime());
      runInAction(() => {
        this.activeTimer = null;
        this.tasks = this.tasks.map((task) => task.id === entry.taskId
          ? { ...task, durationMs: (task.durationMs || 0) + elapsedMs }
          : task);
      });
      await this.loadTasks();
      if (this.reportRange) {
        await this.loadReport(this.reportRange.from, this.reportRange.to, this.reportRange.scope, this.reportRange.userId);
      }
    });
  }

  async loadReport(from, to, scope = 'self', userId = null) {
    const requestId = ++this.reportRequestId;
    const selectedUserId = userId === null ? null : Number(userId);
    if (this.reportScope !== scope || this.reportUserId !== selectedUserId) this.report = null;
    runInAction(() => { this.reportRange = { from, to, scope, userId: selectedUserId }; });
    try {
      const params = { from, to, scope };
      if (selectedUserId !== null) params.userId = selectedUserId;
      const { data } = await api.get('/reports', { params });
      runInAction(() => {
        if (requestId !== this.reportRequestId) return;
        this.report = data;
        this.reportScope = scope;
        this.reportUserId = selectedUserId;
      });
    } catch (error) {
      runInAction(() => {
        if (requestId === this.reportRequestId) this.error = getErrorMessage(error);
      });
    }
  }
}