import express from "express";
import projectControllers from "../controllers/project-controllers.js";
import categoryControllers from "../controllers/category-controllers.js";
import taskControllers from "../controllers/task-controllers.js";
import timerControllers from "../controllers/timer-controllers.js";
import { sequelize } from "../db/db.js";
import { defineModels } from "../db/models.js";
import { createAuthControllers } from "../controllers/auth-controllers.js";
import { createAuthenticateToken } from "../middleware/authenticate-token.js";

const defaultUserModel = defineModels(sequelize).User;

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

export function createRouter({
  User = defaultUserModel,
  authUserModel,
  jwtSecret = process.env.JWT_SECRET,
  authRequired = true,
} = {}) {
  const router = express.Router();
  const resolvedUserModel = authUserModel || User;
  const authControllers = createAuthControllers({ User: resolvedUserModel, jwtSecret });
  const authenticateToken = createAuthenticateToken({ User: resolvedUserModel, jwtSecret });

  router.get('/health', (req, res) => res.json({status: 'ok'}));
  router.post('/auth/register', asyncHandler(authControllers.register));
  router.post('/auth/login', asyncHandler(authControllers.login));
  router.get('/auth/me', asyncHandler(authenticateToken), authControllers.me);

  if (authRequired) router.use(asyncHandler(authenticateToken));

  router.get('/projects', asyncHandler(projectControllers.getAllProjects));

  router.post('/projects', asyncHandler(projectControllers.createProject));

  router.patch('/projects/:id', asyncHandler( projectControllers.updateProject));

  router.delete('/projects/:id', asyncHandler(projectControllers.deleteProject));


  router.get('/categories', asyncHandler(categoryControllers.getAllCategories));

  router.post('/projects/:projectId/categories', asyncHandler(categoryControllers.createCategory));

  router.put('/projects/:projectId/categories/order', asyncHandler(categoryControllers.orderCategories));

  router.patch('/categories/:id', asyncHandler(categoryControllers.updateCategory));

  router.delete('/categories/:id', asyncHandler(categoryControllers.deleteCategory));


  router.get('/tasks', asyncHandler(taskControllers.getAllTasks));

  router.post('/tasks', asyncHandler(taskControllers.createTask));

  router.put('/projects/:projectId/tasks/order', asyncHandler(taskControllers.orderTasks));

  router.patch('/tasks/:id', asyncHandler(taskControllers.updateTask));

  router.delete('/tasks/:id', asyncHandler(taskControllers.deleteTask));

  router.get('/timer', asyncHandler(timerControllers.getTimerState));

  router.post('/timer/start', asyncHandler(timerControllers.startTimer));

  router.post('/timer/stop', asyncHandler(timerControllers.stopTimer));

  router.get('/reports', asyncHandler(timerControllers.reportTimer));

  return router;
}