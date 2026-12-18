import { Transaction } from "sequelize";
import User from "../../models/User";
import AppError from "../../errors/AppError";
import Ticket from "../../models/Ticket";
import UserQueue from "../../models/UserQueue";
import { disconnectBrowserSockets, publishTicketUpdate } from "../../libs/socket";
import ShowTicketService from "../TicketServices/ShowTicketService";
import { retireAccountSessions } from "../AuthServices/BrowserSessions";

const DeleteUserService = async (id: string | number): Promise<void> => {
  const { revokedIds, changed } = await User.sequelize!.transaction({
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
  }, async transaction => {
    const user = await User.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!user) throw new AppError("ERR_NO_USER_FOUND", 404);
    const tickets = await Ticket.findAll({ where: { userId: id }, order: [["id", "ASC"]], transaction, lock: transaction.LOCK.UPDATE });
    const changed = [];
    for (const ticket of tickets) {
      const previous = { status: ticket.status, userId: user.id, queueId: ticket.queueId };
      await ticket.update({ status: ticket.status === "open" ? "pending" : ticket.status, userId: null }, {
        transaction, silent: ticket.status === "closed"
      });
      changed.push({ previous, ticket: await ShowTicketService(ticket.id, undefined, transaction) });
    }
    const revokedIds = await retireAccountSessions([user.id], transaction);
    await UserQueue.destroy({ where: { userId: user.id }, transaction });
    await user.destroy({ transaction });
    return { revokedIds, changed };
  });
  disconnectBrowserSockets(revokedIds);
  for (const { ticket, previous } of changed) await publishTicketUpdate(ticket, previous);
};

export default DeleteUserService;
