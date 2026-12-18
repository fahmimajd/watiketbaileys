import { Op, Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import Whatsapp from "../../models/Whatsapp";
import ShowTicketService from "./ShowTicketService";
import { publishTicketUpdate } from "../../libs/socket";
import type { TicketScope } from "./TicketAccess";

const TICKET_REOPEN_WINDOW_MS = Number(process.env.TICKET_REOPEN_WINDOW_MS || 60 * 60 * 1000);

const FindOrCreateTicketService = async (
  contact: Contact,
  whatsappId: number,
  unreadMessages: number,
  groupContact?: Contact
): Promise<Ticket> => {
  const targetContactId = groupContact ? groupContact.id : contact.id;

  const { ticketId, previous } = await Ticket.sequelize!.transaction({
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED
  }, async transaction => {
    if (!await Whatsapp.findByPk(whatsappId, { transaction, lock: transaction.LOCK.SHARE })) {
      throw new AppError("ERR_NO_WAPP_FOUND", 404);
    }
    const lockedContact = await Contact.findByPk(targetContactId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!lockedContact) throw new Error("Contact not found while assigning ticket");

    let ticket = await Ticket.findOne({
      where: {
        status: {
          [Op.or]: ["open", "pending"]
        },
        contactId: targetContactId,
        whatsappId
      },
      order: [["id", "ASC"]],
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (ticket) {
      await ticket.update({ unreadMessages }, { transaction });
      return { ticketId: ticket.id };
    }

    const lastTicket = await Ticket.findOne({
      where: {
        contactId: targetContactId,
        whatsappId
      },
      order: [["updatedAt", "DESC"], ["id", "DESC"]],
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (lastTicket) {
      const withinReopenWindow =
        lastTicket.status !== "closed" ||
        Date.now() - lastTicket.updatedAt.getTime() <= TICKET_REOPEN_WINDOW_MS;

      if (withinReopenWindow) {
        const previous: TicketScope = { status: lastTicket.status, userId: lastTicket.userId, queueId: lastTicket.queueId };
        await lastTicket.update({
          status: "pending",
          unreadMessages,
          isGroup: !!groupContact,
          userId: null
        }, { transaction });
        return { ticketId: lastTicket.id, previous };
      }
    }

    ticket = await Ticket.create({
      contactId: targetContactId,
      status: "pending",
      isGroup: !!groupContact,
      unreadMessages,
      whatsappId
    }, { transaction });
    return { ticketId: ticket.id };
  });

  const ticket = await ShowTicketService(ticketId);
  if (previous) await publishTicketUpdate(ticket, previous);
  return ticket;
};

export default FindOrCreateTicketService;
