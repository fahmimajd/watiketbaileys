import { QueryInterface } from "sequelize";

const defaults = {
  userCreation: "disabled",
  outOfHours: "disabled",
  outOfHoursMessage: "Kami di luar jam kerja. Kami akan membalas di jam operasional berikutnya.",
  businessHoursStart: "08:00",
  businessHoursEnd: "17:00",
  businessDays: "1,2,3,4,5",
  businessTzOffsetMin: "0"
};

module.exports = {
  up: async ({ sequelize }: QueryInterface) => {
    const rows = Object.entries(defaults);
    await sequelize.query(`
      INSERT INTO Settings (\`key\`, value, createdAt, updatedAt)
      VALUES ${rows.map(() => "(?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").join(", ")}
      ON DUPLICATE KEY UPDATE \`key\` = \`key\`
    `, { replacements: rows.reduce<string[]>((values, [key, value]) => {
      values.push(key, value);
      return values;
    }, []) });
  },
  down: async () => {
    // Defaults can become operator-owned data; rollback must not remove them.
  }
};
