import database from "../../database";
import User from "../../models/User";
import CreateUserService from "../../services/UserServices/CreateUserService";

const truncate = async (): Promise<void> => {
  await database.truncate({ force: true, cascade: true });
};

const disconnect = async (): Promise<void> => {
  return database.connectionManager.close();
};

const useUserFixtures = (): typeof CreateUserService => {
  const ids: number[] = [];
  afterEach(async () => {
    if (ids.length) await User.destroy({ where: { id: ids } });
    ids.length = 0;
  });
  return async data => {
    const user = await CreateUserService(data);
    ids.push(user.id);
    return user;
  };
};

export { truncate, disconnect, useUserFixtures };
