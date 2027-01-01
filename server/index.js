import 'dotenv/config';
import { DataTypes } from 'sequelize';
import { sequelize } from './db/db.js';
import { createApp } from './app.js';
import { defineModels } from './db/models.js';

const models = defineModels(sequelize);
const app = createApp({ jwtSecret: process.env.JWT_SECRET });
const port = Number(process.env.PORT || 3001);

if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
  console.error('Ошибка конфигурации: JWT_SECRET должен содержать не менее 32 байт');
  process.exitCode = 1;
} else {
  try {
    await sequelize.authenticate();
    await sequelize.sync();
    const queryInterface = sequelize.getQueryInterface();
    const userTable = models.User.getTableName();
    const projectTable = models.Project.getTableName();
    const entryTable = models.TimeEntry.getTableName();
    const timerStateTable = models.TimerState.getTableName();
    const userColumns = await queryInterface.describeTable(userTable);
    if (!userColumns.status) {
      await queryInterface.addColumn(userTable, 'status', {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'approved',
      });
    }
    if (!userColumns.role) {
      await queryInterface.addColumn(userTable, 'role', {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'admin',
      });
    }
    if (!userColumns.emailVerifiedAt) {
      await queryInterface.addColumn(userTable, 'emailVerifiedAt', {
        type: DataTypes.DATE,
        allowNull: true,
      });
    }
    if (!userColumns.emailVerificationTokenHash) {
      await queryInterface.addColumn(userTable, 'emailVerificationTokenHash', {
        type: DataTypes.STRING(64),
        allowNull: true,
      });
    }
    if (!userColumns.emailVerificationExpiresAt) {
      await queryInterface.addColumn(userTable, 'emailVerificationExpiresAt', {
        type: DataTypes.DATE,
        allowNull: true,
      });
    }
    const projectColumns = await queryInterface.describeTable(projectTable);
    if (!projectColumns.ownerId) {
      await queryInterface.addColumn(projectTable, 'ownerId', {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: userTable, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    const entryColumns = await queryInterface.describeTable(entryTable);
    if (!entryColumns.userId) {
      await queryInterface.addColumn(entryTable, 'userId', {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: userTable, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    const timerStateColumns = await queryInterface.describeTable(timerStateTable);
    if (!timerStateColumns.userId) {
      await queryInterface.addColumn(timerStateTable, 'userId', {
        type: DataTypes.INTEGER,
        allowNull: true,
        unique: true,
        references: { model: userTable, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      });
    }
    const admin = await models.User.findOne({ where: { role: 'admin' }, order: [['id', 'ASC']] });
    if (admin) {
      await models.Project.update({ ownerId: admin.id }, { where: { ownerId: null } });
      await models.TimeEntry.update({ userId: admin.id }, { where: { userId: null } });
      await models.TimerState.update({ userId: admin.id }, { where: { userId: null } });
    }
    const taskTable = models.Task.getTableName();
    const categoryTable = models.Category.getTableName();
    const taskColumns = await queryInterface.describeTable(taskTable);
    if (!taskColumns.categoryId) {
      await queryInterface.addColumn(taskTable, 'categoryId', {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: categoryTable, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    if (!taskColumns.sortOrder) {
      await queryInterface.addColumn(taskTable, 'sortOrder', {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      });
    }
    if (!taskColumns.imageData) {
      await queryInterface.addColumn(taskTable, 'imageData', {
        type: DataTypes.TEXT,
        allowNull: true,
      });
    }
    if (!taskColumns.assigneeId) {
      await queryInterface.addColumn(taskTable, 'assigneeId', {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: userTable, key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      });
    }
    const categoryColumns = await queryInterface.describeTable(categoryTable);
    if (!categoryColumns.sortOrder) {
      await queryInterface.addColumn(categoryTable, 'sortOrder', {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      });
    }
    if (admin) {
      await models.TimerState.findOrCreate({
        where: { userId: admin.id },
        defaults: { id: admin.id, activeEntryId: null },
      });
    }
    app.listen(port, () => console.log(`API запущено: http://localhost:${port}`));
  } catch (error) {
    console.error('Не удалось подключиться к PostgreSQL:', error.message);
    process.exitCode = 1;
  }
}