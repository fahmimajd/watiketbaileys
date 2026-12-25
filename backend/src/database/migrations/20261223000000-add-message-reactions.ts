import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  async up(queryInterface: QueryInterface) {
    await queryInterface.addColumn("Messages", "whatsappKey", { type: DataTypes.JSON });
    await queryInterface.addColumn("Messages", "reactionState", { type: DataTypes.JSON });
  },

  async down(queryInterface: QueryInterface) {
    await queryInterface.removeColumn("Messages", "reactionState");
    await queryInterface.removeColumn("Messages", "whatsappKey");
  }
};
