import { DataTypes } from 'sequelize';

export function defineModels(sequelize) {
  const User = sequelize.define('User', {
    name: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(254),
      allowNull: false,
      unique: true,
    },
    passwordHash: {
      type: DataTypes.STRING(60),
      allowNull: false,
    },
    instanceKey: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      unique: true,
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'pending',
    },
    emailVerifiedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    emailVerificationTokenHash: {
      type: DataTypes.STRING(64),
      allowNull: true,
    },
    emailVerificationExpiresAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    role: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'user',
    },
  });

  const Project = sequelize.define('Project', {
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
      validate: { notEmpty: true },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '',
    },
    color: {
      type: DataTypes.STRING(7),
      allowNull: false,
      defaultValue: '#6c63ff',
    },
    ownerId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  });

  const Category = sequelize.define('Category', {
    name: {
      type: DataTypes.STRING(80),
      allowNull: false,
      validate: { notEmpty: true },
    },
    sortOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  }, {
    indexes: [{ unique: true, fields: ['projectId', 'name'] }],
  });

  const Task = sequelize.define('Task', {
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: { notEmpty: true },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '',
    },
    imageData: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('todo', 'in_progress', 'done'),
      allowNull: false,
      defaultValue: 'todo',
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high'),
      allowNull: false,
      defaultValue: 'medium',
    },
    dueDate: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    sortOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    assigneeId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  });

  const TaskComment = sequelize.define('TaskComment', {
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: { notEmpty: true },
    },
  });

  const TimeEntry = sequelize.define('TimeEntry', {
    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    endedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  });

  const TimerState = sequelize.define('TimerState', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
    },
    activeEntryId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      unique: true,
    },
  }, { timestamps: false });

  const ProjectAccess = sequelize.define('ProjectAccess', {
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'pending',
    },
  }, {
    indexes: [{ unique: true, fields: ['projectId', 'userId'] }],
  });

  User.hasMany(Project, { as: 'ownedProjects', foreignKey: 'ownerId' });
  Project.belongsTo(User, { as: 'owner', foreignKey: 'ownerId' });
  User.belongsToMany(Project, { through: ProjectAccess, as: 'accessibleProjects', foreignKey: 'userId' });
  Project.belongsToMany(User, { through: ProjectAccess, as: 'members', foreignKey: 'projectId' });
  Project.hasMany(ProjectAccess, { as: 'accessRequests', foreignKey: 'projectId', onDelete: 'CASCADE' });
  ProjectAccess.belongsTo(Project, { as: 'project', foreignKey: 'projectId' });
  User.hasMany(ProjectAccess, { as: 'projectAccessRequests', foreignKey: 'userId', onDelete: 'CASCADE' });
  ProjectAccess.belongsTo(User, { as: 'user', foreignKey: 'userId' });
  Project.hasMany(Task, { as: 'tasks', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  Task.belongsTo(Project, { as: 'project', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' } });
  Project.hasMany(Category, { as: 'categories', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  Category.belongsTo(Project, { as: 'project', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' } });
  Category.hasMany(Task, { as: 'tasks', foreignKey: { name: 'categoryId', allowNull: true, onDelete: 'SET NULL' }, onDelete: 'SET NULL' });
  Task.belongsTo(Category, { as: 'category', foreignKey: { name: 'categoryId', allowNull: true, onDelete: 'SET NULL' } });
  Task.hasMany(TimeEntry, { as: 'timeEntries', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  TimeEntry.belongsTo(Task, { as: 'task', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' } });
  User.hasMany(TimeEntry, { as: 'timeEntries', foreignKey: 'userId' });
  TimeEntry.belongsTo(User, { as: 'user', foreignKey: 'userId' });
  User.hasMany(Task, { as: 'assignedTasks', foreignKey: 'assigneeId' });
  Task.belongsTo(User, { as: 'assignee', foreignKey: 'assigneeId' });
  Task.belongsToMany(User, { through: 'TaskSubscriber', as: 'subscribers', foreignKey: 'taskId', otherKey: 'userId' });
  User.belongsToMany(Task, { through: 'TaskSubscriber', as: 'subscribedTasks', foreignKey: 'userId', otherKey: 'taskId' });
  Task.hasMany(TaskComment, { as: 'comments', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  TaskComment.belongsTo(Task, { as: 'task', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' } });
  User.hasMany(TaskComment, { as: 'taskComments', foreignKey: 'authorId', onDelete: 'CASCADE' });
  TaskComment.belongsTo(User, { as: 'author', foreignKey: 'authorId' });
  User.hasOne(TimerState, { as: 'timerState', foreignKey: 'userId' });
  TimerState.belongsTo(User, { as: 'user', foreignKey: 'userId' });

  return { User, Project, Category, Task, TaskComment, TimeEntry, TimerState, ProjectAccess };
}