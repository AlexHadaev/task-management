import express from "express";
import projectControllers from "../controllers/project-controllers.js";
import categoryControllers from "../controllers/category-controllers.js";
import taskControllers from "../controllers/task-controllers.js";
import timerControllers from "../controllers/timer-controllers.js";

const router = express.Router();

const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

router.get('/health', (req, res) => res.json({status: 'ok'}));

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


export default router;