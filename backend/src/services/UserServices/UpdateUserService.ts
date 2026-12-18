import * as Yup from "yup";

import AppError from "../../errors/AppError";
import { SerializeUser } from "../../helpers/SerializeUser";
import User from "../../models/User";
import UserQueue from "../../models/UserQueue";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import { retireAccountSessions } from "../AuthServices/BrowserSessions";
import { disconnectBrowserSockets } from "../../libs/socket";

interface UserData {
  email?: string;
  password?: string;
  name?: string;
  profile?: string;
  queueIds?: number[];
  whatsappId?: number | "" | null;
}

interface Request {
  userData: UserData;
  userId: string | number;
}

interface Response {
  id: number;
  name: string;
  email: string;
  profile: string;
}

const UpdateUserService = async ({
  userData,
  userId
}: Request): Promise<Response | undefined> => {
  const schema = Yup.object().shape({
    name: Yup.string().min(2),
    email: Yup.string().email(),
    profile: Yup.string(),
    password: Yup.string()
  });

  const { email, password, profile, name, queueIds, whatsappId } = userData;
  const connection = whatsappId === "" ? null : whatsappId;

  try {
    await schema.validate({ email, password, profile, name });
    if (queueIds !== undefined && (!Array.isArray(queueIds) || queueIds.some(id => !Number.isSafeInteger(id) || id <= 0))) {
      throw new Error("Invalid queue IDs");
    }
    if (connection != null && (!Number.isSafeInteger(connection) || connection <= 0)) throw new Error("Invalid connection ID");
  } catch (err) {
    throw new AppError(err.message);
  }

  const { user, revokedIds } = await User.sequelize!.transaction(async transaction => {
    const queues = queueIds === undefined ? undefined : [...new Set(queueIds)].sort((a, b) => a - b);
    for (const id of queues ?? []) {
      if (!await Queue.findByPk(id, { transaction, lock: transaction.LOCK.SHARE })) throw new AppError("ERR_QUEUE_NOT_FOUND");
    }
    if (connection != null && !await Whatsapp.findByPk(connection, { transaction, lock: transaction.LOCK.SHARE })) {
      throw new AppError("ERR_NO_WAPP_FOUND", 404);
    }
    const user = await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) throw new AppError("ERR_NO_USER_FOUND", 404);
    const memberships = queues && await UserQueue.findAll({ where: { userId }, attributes: ["queueId"], transaction });
    const queuesChanged = !!(queues && memberships &&
      (queues.length !== memberships.length || memberships.some(row => !queues.includes(row.queueId))));
    const passwordChanged = !!password && !await user.checkPassword(password);
    const revoke = passwordChanged || queuesChanged || (profile !== undefined && profile !== user.profile) ||
      (connection !== undefined && connection !== user.whatsappId);
    await user.update({ email, name, profile, password: passwordChanged ? password : undefined, whatsappId: connection }, { transaction });
    if (queuesChanged) await user.$set("queues", queues!, { transaction });
    const revokedIds = revoke ? await retireAccountSessions([user.id], transaction) : [];
    await user.reload({ include: ["queues", "whatsapp"], transaction });
    return { user: SerializeUser(user), revokedIds };
  });
  disconnectBrowserSockets(revokedIds);
  return user;
};

export default UpdateUserService;
