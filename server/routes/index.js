import express from 'express';
import { sequelize } from '../db/db.js';
import { defineModels } from '../db/models.js';
import { createAuthControllers } from '../controllers/auth-controllers.js';
import { createAuthenticateToken } from '../middleware/authenticate-token.js';
import ProjectControllers from '../controllers/project-controllers.js';
import CategoryControllers from '../controllers/category-controllers.js';
import TaskControllers from '../controllers/task-controllers.js';
import TimerControllers from '../controllers/timer-controllers.js';
import AccessControllers from '../controllers/access-controllers.js';
import HttpError from '../errors/http-error.js';
import { createVerificationMailer } from '../services/email-service.js';
import { createCommentMailer } from '../services/email-service.js';

const defaultModels = defineModels(sequelize);
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function requireAdmin(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'Требуется авторизация'));
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Доступ разрешён только администратору'));
  return next();
}

export function createRouter({
  User,
  authUserModel,
  models = defaultModels,
  sequelize: database = sequelize,
  jwtSecret = process.env.JWT_SECRET,
  sendVerificationEmail = createVerificationMailer(),
  sendCommentEmail = createCommentMailer(),
  appUrl = process.env.APP_URL,
  authRequired = true,
} = {}) {
  const router = express.Router();
  const resolvedModels = { ...models, User: authUserModel || User || models.User || defaultModels.User };
  const authControllers = createAuthControllers({
    User: resolvedModels.User,
    jwtSecret,
    sendVerificationEmail,
    appUrl,
  });
  const authenticateToken = createAuthenticateToken({ User: resolvedModels.User, jwtSecret });
  const projects = new ProjectControllers(resolvedModels, database);
  const categories = new CategoryControllers(resolvedModels, database);
  const tasks = new TaskControllers(resolvedModels, database, sendCommentEmail);
  const timers = new TimerControllers(resolvedModels, database);
  const access = new AccessControllers(resolvedModels);

  router.get('/health', (req, res) => res.json({ status: 'ok' }));
  router.post('/auth/register', asyncHandler(authControllers.register));
  router.post('/auth/login', asyncHandler(authControllers.login));
  router.post('/auth/activate', asyncHandler(authControllers.activateEmail));
  router.get('/auth/me', asyncHandler(authenticateToken), authControllers.me);

  if (authRequired) router.use(asyncHandler(authenticateToken));

  router.get('/admin/users', requireAdmin, asyncHandler(access.listUsers));
  router.patch('/admin/users/:id/status', requireAdmin, asyncHandler(access.updateUserStatus));

  router.get('/projects/discover', asyncHandler(access.discoverProjects));
  router.post('/projects/:id/access-request', asyncHandler(access.requestProjectAccess));
  router.get('/access-requests/sent', asyncHandler(access.listSentRequests));
  router.get('/access-requests/received', asyncHandler(access.listReceivedRequests));
  router.patch('/access-requests/:projectId/:userId', asyncHandler(access.respondToRequest));

  router.get('/projects', asyncHandler(projects.getAllProjects));
  router.post('/projects', asyncHandler(projects.createProject));
  router.patch('/projects/:id', asyncHandler(projects.updateProject));
  router.delete('/projects/:id', asyncHandler(projects.deleteProject));

  router.get('/categories', asyncHandler(categories.getAllCategories));
  router.post('/projects/:projectId/categories', asyncHandler(categories.createCategory));
  router.put('/projects/:projectId/categories/order', asyncHandler(categories.orderCategories));
  router.patch('/categories/:id', asyncHandler(categories.updateCategory));
  router.delete('/categories/:id', asyncHandler(categories.deleteCategory));

  router.get('/tasks', asyncHandler(tasks.getAllTasks));
  router.post('/tasks', asyncHandler(tasks.createTask));
  router.put('/projects/:projectId/tasks/order', asyncHandler(tasks.orderTasks));
  router.patch('/tasks/:id', asyncHandler(tasks.updateTask));
  router.delete('/tasks/:id', asyncHandler(tasks.deleteTask));
  router.get('/tasks/:id/comments', asyncHandler(tasks.getComments));
  router.post('/tasks/:id/comments', asyncHandler(tasks.createComment));
  router.post('/tasks/:id/subscribers/me', asyncHandler(tasks.subscribe));
  router.delete('/tasks/:id/subscribers/me', asyncHandler(tasks.unsubscribe));

  router.get('/timer', asyncHandler(timers.getTimerState));
  router.post('/timer/start', asyncHandler(timers.startTimer));
  router.post('/timer/stop', asyncHandler(timers.stopTimer));
  router.get('/reports', asyncHandler(timers.reportTimer));

  return router;
}
