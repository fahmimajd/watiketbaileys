import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import Queue from "../../models/Queue";
import User from "../../models/User";
import UserQueue from "../../models/UserQueue";
import Ticket from "../../models/Ticket";
import { disconnectBrowserSockets, publishTicketUpdate } from "../../libs/socket";
import { retireAccountSessions } from "../AuthServices/BrowserSessions";

const DeleteQueueService = async (queueId: number | string): Promise<void> => {
  const { revokedIds, changed } = await Queue.sequelize!.transaction({
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
  }, async transaction => {
    const queue = await Queue.findByPk(queueId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!queue) throw new AppError("ERR_QUEUE_NOT_FOUND");
    const memberships = await UserQueue.findAll({ where: { queueId }, attributes: ["userId"], transaction });
    const users = await User.findAll({ where: { id: memberships.map(row => row.userId) }, attributes: ["id"],
      order: [["id", "ASC"]], transaction, lock: transaction.LOCK.UPDATE });
    const current = await UserQueue.findAll({ where: { queueId }, attributes: ["userId"], transaction, lock: transaction.LOCK.UPDATE });
    const currentIds = new Set(current.map(row => row.userId));
    const sessions = await retireAccountSessions(users.filter(user => currentIds.has(user.id)).map(user => user.id), transaction);
    await UserQueue.destroy({ where: { queueId }, transaction });
    const changed = await Ticket.findAll({ attributes: ["id", "status", "userId", "queueId"],
      where: { queueId }, order: [["id", "ASC"]], transaction, lock: transaction.LOCK.UPDATE });
    await queue.destroy({ transaction });
    return { revokedIds: sessions, changed };
  });
  disconnectBrowserSockets(revokedIds);
  for (const ticket of changed) {
    const previous = { status: ticket.status, userId: ticket.userId, queueId: ticket.queueId };
    ticket.setDataValue("queueId", null);
    await publishTicketUpdate(ticket, previous);
  }
};

export default DeleteQueueService;
