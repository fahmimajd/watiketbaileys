import { QueryInterface, DataTypes } from "sequelize";

module.exports = {
  up: (queryInterface: QueryInterface) =>
    queryInterface.changeColumn("Users", "profile", {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "user"
    }),
  down: (queryInterface: QueryInterface) =>
    queryInterface.changeColumn("Users", "profile", {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "admin"
    })
};
