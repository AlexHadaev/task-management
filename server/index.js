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
    const categoryColumns = await queryInterface.describeTable(categoryTable);
    if (!categoryColumns.sortOrder) {
      await queryInterface.addColumn(categoryTable, 'sortOrder', {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      });
    }
    await models.TimerState.findOrCreate({ where: { id: 1 }, defaults: { activeEntryId: null } });
    app.listen(port, () => console.log(`API запущено: http://localhost:${port}`));
  } catch (error) {
    console.error('Не удалось подключиться к PostgreSQL:', error.message);
    process.exitCode = 1;
  }
}