import { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import GetTicketWbot from "../../helpers/GetTicketWbot";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";

import formatBody from "../../helpers/Mustache";
import { buildJidFromNumber } from "../../helpers/Jid";
import { simulateTyping, randomDelay, waitForRateLimitSlot, recordSend } from "../../helpers/antiBan";

interface Request {
  body: string;
  ticket: Ticket;
  quotedMsg?: Message;
  transaction?: Transaction;
}

const SendWhatsAppMessage = async ({
  body,
  ticket,
  quotedMsg,
  transaction
}: Request): Promise<any> => {
  try {
    const isGroupChat = ticket.isGroup || ticket.contact?.isGroup;
    const contactNumber = ticket.contact.number;
    const jid = buildJidFromNumber(contactNumber, !!isGroupChat);

    const text = formatBody(body, ticket.contact);
    let quoted: any = undefined;
    if (quotedMsg) {
      const fullQuoted = await Message.findOne({
        where: { id: quotedMsg.id, ticketId: ticket.id }, include: ["contact"], transaction
      });
      if (!fullQuoted) throw new AppError("ERR_INVALID_QUOTED_MESSAGE", 400);

      const participantContact = fullQuoted.contact;
      const participant = isGroupChat && !fullQuoted.fromMe && participantContact && !participantContact.isGroup
        ? buildJidFromNumber(participantContact.number, false)
        : undefined;

      const quotedContent = fullQuoted.mediaType && fullQuoted.mediaType !== "chat"
        ? { extendedTextMessage: { text: fullQuoted.body || "" } }
        : { conversation: fullQuoted.body || "" };

      quoted = {
        key: { remoteJid: jid, id: fullQuoted.id, fromMe: fullQuoted.fromMe, participant },
        message: quotedContent
      };
    }

    const wbot = GetTicketWbot(ticket);
    if (!transaction) {
      await waitForRateLimitSlot();
      await simulateTyping(wbot, jid);
      await randomDelay();
    }
    const sentMessage: any = await (wbot as any).sendMessage(jid, { text }, { linkPreview: false, quoted });
    recordSend();

    await ticket.update({ lastMessage: body }, { transaction });
    return sentMessage as any;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError("ERR_SENDING_WAPP_MSG");
  }
};

export default SendWhatsAppMessage;
