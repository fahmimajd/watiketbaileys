import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import CheckContactOpenTickets from "../../helpers/CheckContactOpenTickets";
import GetDefaultWhatsApp from "../../helpers/GetDefaultWhatsApp";
import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import ShowTicketService from "./ShowTicketService";
import Queue from "../../models/Queue";
import Whatsapp from "../../models/Whatsapp";
import { TicketScope, TicketActor, canClaimTicket, findTicketActor, loadTicketActor, lockTicketAccounts, validateTicketRecipient } from "./TicketAccess";

const TICKET_REOPEN_WINDOW_MS = Number(process.env.TICKET_REOPEN_WINDOW_MS || 60 * 60 * 1000);

interface Request {
  contactId: number;
  status: string;
  userId: number;
  queueId?: number | null;
  actorId: string | number;
}

const CreateTicketService = async ({
  contactId,
  status,
  userId,
  queueId,
  actorId
}: Request): Promise<{ ticket: Ticket; previous?: TicketScope }> => {
  if (!Number.isSafeInteger(contactId) || contactId <= 0 || !Number.isSafeInteger(userId) || userId <= 0 ||
      !["open", "pending", "closed"].includes(status) ||
      (queueId != null && (!Number.isSafeInteger(queueId) || queueId <= 0))) {
    throw new AppError("ERR_INVALID_TICKET_UPDATE", 400);
  }
  const authorize = (actor: TicketActor) => {
    if (actor.profile !== "admin" && (userId !== actor.id || status !== "open" ||
        (queueId != null && !actor.queueIds.includes(queueId)))) {
      throw new AppError("ERR_NO_PERMISSION", 403);
    }
  };
  const recipientFor = async (actor: TicketActor, transaction?: Transaction) => {
    const recipient = actor.id === userId ? actor : await findTicketActor(userId, transaction);
    if (!recipient) throw new AppError("ERR_INVALID_TICKET_ASSIGNEE", 400);
    return recipient;
  };
  const initialActor = await loadTicketActor(actorId);
  authorize(initialActor);
  const initialRecipient = await recipientFor(initialActor);
  const defaultWhatsapp = await GetDefaultWhatsApp(userId);
  const requestedQueueId = queueId === undefined && initialRecipient.queueIds.length === 1
    ? initialRecipient.queueIds[0] : queueId ?? null;
  return Ticket.sequelize!.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async transaction => {
    const queue = requestedQueueId === null ? null : await Queue.findByPk(requestedQueueId, { transaction, lock: transaction.LOCK.SHARE });
    const whatsapp = await Whatsapp.findByPk(defaultWhatsapp.id, { transaction, lock: transaction.LOCK.SHARE });
    await lockTicketAccounts([actorId, userId], transaction);
    const actor = await loadTicketActor(actorId, transaction);
    authorize(actor);
    const recipient = await recipientFor(actor, transaction);
    if (!whatsapp) throw new AppError("ERR_NO_WAPP_FOUND", 404);
    const effectiveWhatsappId = recipient.whatsappId ?? (await Whatsapp.findOne({
      where: { isDefault: true }, attributes: ["id"], transaction
    }))?.id;
    if (effectiveWhatsappId !== whatsapp.id) {
      throw new AppError("ERR_INVALID_TICKET_UPDATE", 409);
    }
    if (queueId != null && !queue) throw new AppError("ERR_QUEUE_NOT_FOUND", 404);
    const contact = await Contact.findByPk(contactId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!contact) throw new AppError("ERR_NO_CONTACT_FOUND", 404);
    await CheckContactOpenTickets(contactId, defaultWhatsapp.id, transaction);

    const lastTicket = await Ticket.findOne({
      where: { contactId, whatsappId: defaultWhatsapp.id },
      order: [["updatedAt", "DESC"], ["id", "DESC"]],
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (lastTicket?.status === "closed" && Date.now() - lastTicket.updatedAt.getTime() <= TICKET_REOPEN_WINDOW_MS) {
      const destination = queueId === undefined ? lastTicket.queueId : queueId;
      if (actor.profile !== "admin" && (destination !== lastTicket.queueId || !canClaimTicket(actor, lastTicket))) {
        throw new AppError("ERR_NO_PERMISSION", 403);
      }
      await validateTicketRecipient(userId, destination, transaction);
      const previous = { status: lastTicket.status, userId: lastTicket.userId, queueId: lastTicket.queueId };
      await lastTicket.update({ status, userId, queueId: destination, isGroup: contact.isGroup, unreadMessages: 0 }, { transaction });
      return { previous, ticket: await ShowTicketService(lastTicket.id, undefined, transaction) };
    }

    if (queueId === undefined) {
      queueId = recipient.queueIds.length === 1 ? recipient.queueIds[0] : null;
      if (queueId !== requestedQueueId || (queueId !== null && !queue)) throw new AppError("ERR_INVALID_TICKET_UPDATE", 409);
    }
    await validateTicketRecipient(userId, queueId, transaction);
    const ticket = await Ticket.create({
      contactId, whatsappId: defaultWhatsapp.id, status, userId, queueId,
      isGroup: contact.isGroup, unreadMessages: 0
    }, { transaction });
    return { ticket: await ShowTicketService(ticket.id, undefined, transaction) };
  });
};

export default CreateTicketService;
