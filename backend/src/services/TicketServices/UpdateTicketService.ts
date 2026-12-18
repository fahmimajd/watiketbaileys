import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import Contact from "../../models/Contact";
import Message from "../../models/Message";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import { canClaimTicket, canReadTicket, canWorkTicket, loadTicketActor, lockTicketAccounts, validateTicketRecipient } from "./TicketAccess";
import CheckContactOpenTickets from "../../helpers/CheckContactOpenTickets";
import { publishTicketUpdate } from "../../libs/socket";
import Ticket from "../../models/Ticket";
import ShowTicketService from "./ShowTicketService";

interface TicketData {
  status?: string;
  userId?: number | null;
  queueId?: number | null;
  whatsappId?: number;
}

interface Request {
  ticketData: TicketData;
  ticketId: string | number;
  actorId?: string | number;
}

interface Response {
  ticket: Ticket;
  closed: boolean;
}

const UpdateTicketService = async ({
  ticketData,
  ticketId,
  actorId
}: Request): Promise<Response> => {
  const { status, queueId, userId, whatsappId } = ticketData;
  if ((status !== undefined && !["open", "pending", "closed"].includes(status)) ||
      [userId, queueId, whatsappId].some(value => value != null && (!Number.isSafeInteger(value) || value <= 0)) ||
      whatsappId === null) {
    throw new AppError("ERR_INVALID_TICKET_UPDATE", 400);
  }

  const current = await Ticket.findByPk(ticketId, { attributes: ["contactId", "userId"] });
  if (!current) throw new AppError("ERR_NO_TICKET_FOUND", 404);
  const { previous, updatedTicket, closing } = await Ticket.sequelize!.transaction({
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
  }, async transaction => {
    const destination = queueId == null ? null : await Queue.findByPk(queueId, { transaction, lock: transaction.LOCK.SHARE });
    const connection = whatsappId === undefined ? null : await Whatsapp.findByPk(whatsappId, { transaction, lock: transaction.LOCK.SHARE });
    await lockTicketAccounts([actorId, userId, queueId != null && userId === undefined ? current.userId : null], transaction);
    const contact = await Contact.findByPk(current.contactId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!contact) throw new AppError("ERR_NO_TICKET_FOUND", 404);
    const ticket = await Ticket.findByPk(ticketId, { transaction, lock: transaction.LOCK.UPDATE });
    const actor = actorId === undefined ? undefined : await loadTicketActor(actorId, transaction);
    if (!ticket || (actor && !canReadTicket(actor, ticket))) {
      throw new AppError("ERR_NO_TICKET_FOUND", 404);
    }

    if (queueId != null && !destination) throw new AppError("ERR_QUEUE_NOT_FOUND", 404);
    if (whatsappId !== undefined && !connection) throw new AppError("ERR_NO_WAPP_FOUND", 404);

    const oldStatus = ticket.status;
    const oldUserId = ticket.userId;
    const previous = { status: oldStatus, userId: oldUserId, queueId: ticket.queueId };
    const newQueueId = queueId === undefined ? ticket.queueId : queueId;
    let newStatus = status ?? oldStatus;
    let newUserId = userId === undefined ? oldUserId : userId;
    const queueChanged = newQueueId !== ticket.queueId;
    const claiming = actor && actor.profile !== "admin" && oldStatus !== "open" && newStatus === "open" &&
      userId === actor.id && !queueChanged && canClaimTicket(actor, ticket);

    if (actor && actor.profile !== "admin") {
      if (whatsappId !== undefined || (!claiming && !canWorkTicket(actor, ticket))) {
        throw new AppError("ERR_NO_PERMISSION", 403);
      }
      if (newStatus === "closed" && (queueChanged || newUserId !== actor.id)) {
        throw new AppError("ERR_INVALID_TICKET_UPDATE", 400);
      }
    }

    if (oldStatus === "open" && queueChanged && ticket.queueId !== null && userId === undefined && newStatus !== "closed") {
      newStatus = "pending";
    }
    if (oldStatus === "open" && newStatus === "pending" && userId === undefined) newUserId = null;
    if (newStatus === "open" && userId === null) newStatus = "pending";
    if (newStatus === "open" && !newUserId && oldStatus !== "open") {
      throw new AppError("ERR_INVALID_TICKET_ASSIGNEE", 400);
    }
    if (queueChanged && userId === undefined && newUserId !== null && newUserId !== current.userId) {
      throw new AppError("ERR_INVALID_TICKET_UPDATE", 409);
    }
    if (!claiming && newUserId !== null && (newUserId !== oldUserId || queueChanged ||
        (newStatus !== "closed" && actor?.profile === "admin" && userId !== undefined))) {
      await validateTicketRecipient(newUserId, newQueueId, transaction);
    }
    if ((whatsappId !== undefined && whatsappId !== ticket.whatsappId) ||
        (oldStatus === "closed" && newStatus !== "closed")) {
      await CheckContactOpenTickets(ticket.contactId, whatsappId ?? ticket.whatsappId, transaction);
    }
    const closing = newStatus === "closed" && oldStatus !== "closed";
    if (closing) await Message.update({ read: true }, { where: { ticketId: ticket.id, read: false }, transaction });
    await ticket.update({
      status: newStatus, queueId: newQueueId, userId: newUserId,
      whatsappId: whatsappId ?? ticket.whatsappId,
      unreadMessages: closing ? 0 : ticket.unreadMessages
    }, { transaction });
    return { previous, updatedTicket: await ShowTicketService(ticket.id, undefined, transaction), closing };
  });

  await publishTicketUpdate(updatedTicket, previous);
  return { ticket: updatedTicket, closed: closing };
};

export default UpdateTicketService;
