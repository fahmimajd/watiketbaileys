import { Transaction } from "sequelize";
import fs from "fs";
import AppError from "../../errors/AppError";
import GetTicketWbot from "../../helpers/GetTicketWbot";
import Ticket from "../../models/Ticket";

import formatBody from "../../helpers/Mustache";
import { buildJidFromNumber } from "../../helpers/Jid";
import { simulateTyping, randomDelay, waitForRateLimitSlot, recordSend } from "../../helpers/antiBan";

interface Request {
  media: Express.Multer.File;
  ticket: Ticket;
  body?: string;
  transaction?: Transaction;
}

const SendWhatsAppMedia = async ({
  media,
  ticket,
  body,
  transaction
}: Request): Promise<any> => {
  try {
    const wbot = GetTicketWbot(ticket);
    const hasBody = body ? formatBody(body as string, ticket.contact) : undefined;
    const isGroupChat = ticket.isGroup || ticket.contact?.isGroup;
    const contactNumber = ticket.contact.number;
    const jid = buildJidFromNumber(contactNumber, !!isGroupChat);

    const data = fs.readFileSync(media.path);
    const mimetype = media.mimetype;
    const filename = media.originalname || media.filename;

    let content: any = {};
    if (mimetype.startsWith("image/")) {
      content = { image: data, caption: hasBody };
    } else if (mimetype.startsWith("video/")) {
      content = { video: data, caption: hasBody };
    } else if (mimetype.startsWith("audio/")) {
      content = { audio: data, mimetype, ptt: true };
    } else {
      content = { document: data, mimetype, fileName: filename, caption: hasBody };
    }

    if (!transaction) {
      await waitForRateLimitSlot();
      if (!mimetype.startsWith("audio/")) await simulateTyping(wbot, jid);
      await randomDelay();
    }
    const sentMessage = await (wbot as any).sendMessage(jid, content);
    recordSend();

    await ticket.update({ lastMessage: body || media.filename }, { transaction });

    fs.unlinkSync(media.path);

    return sentMessage as any;
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.log(err);
    throw new AppError("ERR_SENDING_WAPP_MSG");
  }
};

export default SendWhatsAppMedia;
