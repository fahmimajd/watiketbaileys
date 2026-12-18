import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";
import GetTicketWbot from "../../helpers/GetTicketWbot";

const DeleteWhatsAppMessage = async (messageId: string, ticket: Ticket, transaction: Transaction): Promise<Message> => {
  const message = await Message.findOne({ where: { id: messageId, ticketId: ticket.id }, transaction });
  if (!message) throw new AppError("ERR_NO_MESSAGE_FOUND", 404);
  if (!message.fromMe) throw new AppError("ERR_NO_PERMISSION", 403);

  const wbot = GetTicketWbot(ticket);
  const isGroupChat = ticket.isGroup || ticket.contact?.isGroup;
  const contactNumber = ticket.contact.number;
  const jid = contactNumber.includes("@")
    ? contactNumber
    : `${contactNumber}@${isGroupChat ? "g.us" : "s.whatsapp.net"}`;
  try {
    await wbot.sendMessage(jid, { delete: { remoteJid: jid, id: messageId, fromMe: message.fromMe } });
  } catch (err) {
    throw new AppError("ERR_DELETE_WAPP_MSG");
  }

  await message.update({ isDeleted: true }, { transaction });

  return message;
};

export default DeleteWhatsAppMessage;
