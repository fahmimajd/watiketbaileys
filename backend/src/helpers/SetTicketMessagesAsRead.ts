import { Transaction } from "sequelize";
import { publishTicketEvent } from "../libs/socket";
import Message from "../models/Message";
import Ticket from "../models/Ticket";
import { logger } from "../utils/logger";
import GetTicketWbot from "./GetTicketWbot";
import { randomDelay } from "./antiBan";
import readReceiptKey from "./ReadReceiptKey";

export const waitForReadReceiptDelay = (): Promise<void> => randomDelay(
  Number(process.env.ANTI_BAN_READ_RECEIPT_MIN_MS ?? 2000),
  Number(process.env.ANTI_BAN_READ_RECEIPT_MAX_MS ?? 8000)
);

const SetTicketMessagesAsRead = async (ticket: Ticket, transaction?: Transaction): Promise<void> => {
  const pending = await Message.findAll({
    where: { ticketId: ticket.id, read: false, fromMe: false }, order: [["createdAt", "DESC"]],
    include: ticket.isGroup || ticket.contact?.isGroup ? [{ association: "contact", attributes: ["number", "isGroup"] }] : [],
    limit: 10, transaction
  });
  await Message.update(
    { read: true },
    {
      transaction,
      where: {
        ticketId: ticket.id,
        read: false
      }
    }
  );

  await ticket.update({ unreadMessages: 0 }, { transaction });

  if (pending.length && ticket.contact && ticket.whatsappId) try {
    const keys = pending.map(message => readReceiptKey(ticket, message)).filter((key): key is NonNullable<typeof key> => !!key);
    if (keys.length) {
      const wbot = GetTicketWbot(ticket);
      if (!transaction) await waitForReadReceiptDelay();
      await wbot.readMessages(keys);
    }
  } catch (err) {
    logger.warn(
      `Could not mark messages as read. Maybe whatsapp session disconnected? Err: ${err}`
    );
  }

  const publish = () => publishTicketEvent(ticket.id, "ticket", { action: "updateUnread", ticketId: ticket.id }, [ticket.status, "notification"]);
  if (transaction) transaction.afterCommit(publish);
  else await publish();
};

export default SetTicketMessagesAsRead;
