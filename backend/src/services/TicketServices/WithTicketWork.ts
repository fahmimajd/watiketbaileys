import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import Ticket from "../../models/Ticket";
import ShowTicketService from "./ShowTicketService";
import { canReadTicket, canWorkTicket, loadTicketActor, TicketActor } from "./TicketAccess";

export const assertTicketWork = (actor: TicketActor, ticket: Ticket): void => {
  if (!canReadTicket(actor, ticket)) throw new AppError("ERR_NO_TICKET_FOUND", 404);
  if (!canWorkTicket(actor, ticket)) throw new AppError("ERR_NO_PERMISSION", 403);
};

const withTicketWork = async <T>(
  userId: string | number,
  ticketId: string | number,
  work: (ticket: Ticket, transaction: Transaction) => Promise<T>
): Promise<T> => Ticket.sequelize!.transaction(async transaction => {
  const locked = await Ticket.findByPk(ticketId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!locked) throw new AppError("ERR_NO_TICKET_FOUND", 404);
  const actor = await loadTicketActor(userId, transaction);
  assertTicketWork(actor, locked);
  const ticket = await ShowTicketService(locked.id, actor, transaction);
  return work(ticket, transaction);
});

export default withTicketWork;
