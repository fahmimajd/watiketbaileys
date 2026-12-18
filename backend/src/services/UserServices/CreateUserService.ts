import * as Yup from "yup";

import AppError from "../../errors/AppError";
import { SerializeUser } from "../../helpers/SerializeUser";
import User from "../../models/User";
import Queue from "../../models/Queue";

interface Request {
  email: string;
  password: string;
  name: string;
  queueIds?: number[];
  profile?: string;
  whatsappId?: number;
}

interface Response {
  email: string;
  name: string;
  id: number;
  profile: string;
}

const CreateUserService = async ({
  email,
  password,
  name,
  queueIds = [],
  profile = "user",
  whatsappId
}: Request): Promise<Response> => {
  const schema = Yup.object().shape({
    name: Yup.string().required().min(2),
    email: Yup.string()
      .email()
      .required()
      .test(
        "Check-email",
        "An user with this email already exists.",
        async value => {
          if (!value) return false;
          const emailExists = await User.findOne({
            where: { email: value }
          });
          return !emailExists;
        }
      ),
    password: Yup.string().required().min(5)
  });

  try {
    await schema.validate({ email, password, name });
  } catch (err) {
    throw new AppError(err.message);
  }

  if (!Array.isArray(queueIds) || queueIds.some(id => !Number.isSafeInteger(id) || id <= 0)) {
    throw new AppError("Invalid queue IDs");
  }
  return User.sequelize!.transaction(async transaction => {
    const queues = [...new Set(queueIds)].sort((a, b) => a - b);
    for (const id of queues) {
      if (!await Queue.findByPk(id, { transaction, lock: transaction.LOCK.SHARE })) throw new AppError("ERR_QUEUE_NOT_FOUND");
    }
    const user = await User.create({ email, password, name, profile, whatsappId: whatsappId || null }, { transaction });
    if (queues.length) await user.$set("queues", queues, { transaction });
    await user.reload({ include: ["queues", "whatsapp"], transaction });
    return SerializeUser(user);
  });
};

export default CreateUserService;
