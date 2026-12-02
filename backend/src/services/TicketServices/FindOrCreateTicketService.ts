import { Op } from "sequelize";
import Contact from "../../models/Contact";
import Ticket from "../../models/Ticket";
import ShowTicketService from "./ShowTicketService";

const TICKET_REOPEN_WINDOW_MS = Number(process.env.TICKET_REOPEN_WINDOW_MS || 60 * 60 * 1000);

const FindOrCreateTicketService = async (
  contact: Contact,
  whatsappId: number,
  unreadMessages: number,
  groupContact?: Contact
): Promise<Ticket> => {
  const targetContactId = groupContact ? groupContact.id : contact.id;

  const ticketId = await Ticket.sequelize!.transaction(async transaction => {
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
      transaction
    });

    if (ticket) {
      await ticket.update({ unreadMessages }, { transaction });
      return ticket.id;
    }

    const lastTicket = await Ticket.findOne({
      where: {
        contactId: targetContactId,
        whatsappId
      },
      order: [["updatedAt", "DESC"]],
      transaction
    });

    if (lastTicket) {
      const withinReopenWindow =
        lastTicket.status !== "closed" ||
        Date.now() - lastTicket.updatedAt.getTime() <= TICKET_REOPEN_WINDOW_MS;

      if (withinReopenWindow) {
        await lastTicket.update({
          status: "pending",
          unreadMessages,
          isGroup: !!groupContact,
          userId: null
        }, { transaction });
        return lastTicket.id;
      }
    }

    ticket = await Ticket.create({
      contactId: targetContactId,
      status: "pending",
      isGroup: !!groupContact,
      unreadMessages,
      whatsappId
    }, { transaction });
    return ticket.id;
  });

  return ShowTicketService(ticketId);
};

export default FindOrCreateTicketService;
