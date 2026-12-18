import Whatsapp from "../../models/Whatsapp";
import AppError from "../../errors/AppError";
import User from "../../models/User";
import { disconnectBrowserSockets } from "../../libs/socket";
import { retireAccountSessions } from "../AuthServices/BrowserSessions";

const DeleteWhatsAppService = async (id: number): Promise<void> => {
  const revokedIds = await Whatsapp.sequelize!.transaction(async transaction => {
    const whatsapp = await Whatsapp.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!whatsapp) throw new AppError("ERR_NO_WAPP_FOUND", 404);
    const users = await User.findAll({ where: { whatsappId: id }, attributes: ["id"], order: [["id", "ASC"]],
      transaction, lock: transaction.LOCK.UPDATE });
    const sessions = await retireAccountSessions(users.map(user => user.id), transaction);
    await whatsapp.destroy({ transaction });
    return sessions;
  });
  disconnectBrowserSockets(revokedIds);
};

export default DeleteWhatsAppService;
