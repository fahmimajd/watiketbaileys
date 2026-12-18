import { Transaction } from "sequelize";
import { getWbot } from "../../libs/wbot";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";
import { logger } from "../../utils/logger";
import readReceiptKey from "../../helpers/ReadReceiptKey";

export const SendReadReceiptService = async (ticket: Ticket, transaction: Transaction): Promise<void> => {
  const ticketId = ticket.id;
  try {
    if (!ticket.whatsappId || !ticket.contact) return;
    const unreadMessages = await Message.findAll({
      where: {
        ticketId,
        fromMe: false,
        read: false
      },
      order: [["createdAt", "DESC"]],
      include: ticket.isGroup || ticket.contact.isGroup ? [{ association: "contact", attributes: ["number", "isGroup"] }] : [],
      transaction,
      limit: 50
    });

    if (unreadMessages.length === 0) {
      return;
    }

    const wbot = getWbot(ticket.whatsappId);

    for (const message of unreadMessages) {
      const key = readReceiptKey(ticket, message);
      try {
        if (key) await wbot.readMessages([key]);
        await message.update({ read: true }, { transaction });
      } catch (err) {
        logger.error(`Failed to send read receipt for message ${message.id}: ${err}`);
      }
    }
  } catch (err) {
    logger.error(`SendReadReceiptService error: ${err}`);
    throw err;
  }
};
