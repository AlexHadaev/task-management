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
  }, { timestamps: false });

  Project.hasMany(Task, { as: 'tasks', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  Task.belongsTo(Project, { as: 'project', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' } });
  Project.hasMany(Category, { as: 'categories', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  Category.belongsTo(Project, { as: 'project', foreignKey: { name: 'projectId', allowNull: false, onDelete: 'CASCADE' } });
  Category.hasMany(Task, { as: 'tasks', foreignKey: { name: 'categoryId', allowNull: true, onDelete: 'SET NULL' }, onDelete: 'SET NULL' });
  Task.belongsTo(Category, { as: 'category', foreignKey: { name: 'categoryId', allowNull: true, onDelete: 'SET NULL' } });
  Task.hasMany(TimeEntry, { as: 'timeEntries', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' }, onDelete: 'CASCADE' });
  TimeEntry.belongsTo(Task, { as: 'task', foreignKey: { name: 'taskId', allowNull: false, onDelete: 'CASCADE' } });

  return { User, Project, Category, Task, TimeEntry, TimerState };
}