import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: (queryInterface: QueryInterface) => queryInterface.createTable("FailedMediaRecoveries", {
    messageId: {
      type: DataTypes.STRING,
      primaryKey: true,
      allowNull: false,
      references: { model: "Messages", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE"
    },
    payload: { type: DataTypes.TEXT, allowNull: false },
    expiresAt: { type: DataTypes.DATE, allowNull: false }
  }),
  down: (queryInterface: QueryInterface) => queryInterface.dropTable("FailedMediaRecoveries")
};
