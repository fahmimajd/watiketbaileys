import { QueryInterface } from "sequelize";
import { hash } from "bcryptjs";

module.exports = {
  up: async (queryInterface: QueryInterface) => {
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !password || password.length < 16 || Buffer.byteLength(password) > 72) {
      throw new Error("Set BOOTSTRAP_ADMIN_EMAIL and a unique admin password (at least 16 characters, at most 72 bytes)");
    }
    return queryInterface.bulkInsert(
      "Users",
      [
        {
          name: "Administrador",
          email,
          passwordHash: await hash(password, 12),
          profile: "admin",
          tokenVersion: 0,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ],
      {}
    );
  },

  down: () => {
    throw new Error("Remove a provisioned administrator explicitly; seed rollback does not delete accounts");
  }
};
