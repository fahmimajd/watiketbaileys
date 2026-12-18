import { Transaction } from "sequelize";
import User from "../../models/User";
import AppError from "../../errors/AppError";
import { openBrowserSession } from "../AuthServices/BrowserSessions";
import { SerializeUser } from "../../helpers/SerializeUser";

interface Request {
  email: string;
  password: string;
}

interface Response {
  serializedUser: ReturnType<typeof SerializeUser>;
  token: string;
  sessionId: string;
  refreshToken: string;
}

const AuthUserService = async ({
  email,
  password
}: Request): Promise<Response> => {
  return User.sequelize!.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async transaction => {
    const account = await User.findOne({ where: { email }, transaction, lock: transaction.LOCK.UPDATE });
    if (!account || !(await account.checkPassword(password))) {
      throw new AppError("ERR_INVALID_CREDENTIALS", 401);
    }
    const user = await account.reload({ include: ["queues", "whatsapp"], transaction });
    return { serializedUser: SerializeUser(user), ...await openBrowserSession(user.id, transaction) };
  });
};

export default AuthUserService;
