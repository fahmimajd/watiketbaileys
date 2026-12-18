import Ticket from "../../models/Ticket";
import AppError from "../../errors/AppError";
import { loadTicketActor } from "./TicketAccess";

const DeleteTicketService = (id: string, actorId: string | number): Promise<Ticket> =>
  Ticket.sequelize!.transaction(async transaction => {
    const ticket = await Ticket.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if ((await loadTicketActor(actorId, transaction)).profile !== "admin") {
      throw new AppError("ERR_NO_PERMISSION", 403);
    }
    if (!ticket) throw new AppError("ERR_NO_TICKET_FOUND", 404);
    await ticket.destroy({ transaction });
    return ticket;
  });

export default DeleteTicketService;
