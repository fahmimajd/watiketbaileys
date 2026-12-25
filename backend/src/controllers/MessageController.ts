import { Request, Response } from "express";
import { promises as fs } from "fs";
import AppError from "../errors/AppError";

import SetTicketMessagesAsRead, { waitForReadReceiptDelay } from "../helpers/SetTicketMessagesAsRead";
import { publishMessageEvent } from "../libs/socket";
import Message from "../models/Message";
import Ticket from "../models/Ticket";

import ListMessagesService from "../services/MessageServices/ListMessagesService";
import { publicMessage } from "../services/MessageServices/MessageReactionView";
import { sendWhatsAppReaction } from "../services/WbotServices/WhatsAppReactions";
import withTicketWork, { assertTicketWork } from "../services/TicketServices/WithTicketWork";
import ShowTicketService from "../services/TicketServices/ShowTicketService";
import { canReadTicket, canWorkTicket, loadTicketActor } from "../services/TicketServices/TicketAccess";
import DeleteWhatsAppMessage from "../services/WbotServices/DeleteWhatsAppMessage";
import SendWhatsAppMedia from "../services/WbotServices/SendWhatsAppMedia";
import SendWhatsAppMessage from "../services/WbotServices/SendWhatsAppMessage";
import { SendReadReceiptService } from "../services/WbotServices/SendReadReceiptService";
import RetryFailedMediaService from "../services/WbotServices/RetryFailedMediaService";
import { randomDelay, simulateTyping, waitForRateLimitSlot } from "../helpers/antiBan";
import { getWbot } from "../libs/wbot";
import { buildJidFromNumber } from "../helpers/Jid";
import { logger } from "../utils/logger";

type IndexQuery = {
  pageNumber: string;
};

type MessageData = {
  body: string;
  fromMe: boolean;
  read: boolean;
  quotedMsg?: Message;
};

const historyReceipts = new Map<string, Promise<void>>();
const historyReceiptKey = (userId: string | number, ticketId: string | number): string => `${userId}:${Number(ticketId)}`;

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { ticketId } = req.params;
  const { pageNumber } = req.query as IndexQuery;

  const { count, messages, ticket, hasMore } = await ListMessagesService({
    pageNumber,
    ticketId,
    userId: req.user.id
  });

  const actor = await loadTicketActor(req.user.id);
  const current = await Ticket.findByPk(ticket.id, { attributes: ["status", "userId", "queueId", "unreadMessages"] });
  if (!current || !canReadTicket(actor, current)) throw new AppError("ERR_NO_TICKET_FOUND", 404);

  if (current.status === "open" && current.unreadMessages && canWorkTicket(actor, current)) {
    const key = historyReceiptKey(actor.id, ticket.id);
    if (!historyReceipts.has(key)) {
      const receipt = waitForReadReceiptDelay()
        .then(() => withTicketWork(actor.id, ticket.id, async (latest, transaction) => {
          if (latest.status === "open" && latest.unreadMessages) await SetTicketMessagesAsRead(latest, transaction);
        }))
        .catch(err => {
          if (err instanceof AppError && (err.statusCode === 404 || err.statusCode === 403)) return;
          logger.error({ err, ticketId: ticket.id }, "Could not mark ticket history as read");
        })
        .finally(() => { historyReceipts.delete(key); });
      historyReceipts.set(key, receipt);
    }
  }

  return res.json({ count, messages: messages.map(message => publicMessage(message, ticket.whatsappId)), ticket, hasMore });
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { body, quotedMsg }: MessageData = req.body;
  const medias = req.files as Express.Multer.File[];

  const { ticketId } = req.params;
  const send = async (media?: Express.Multer.File) => {
    const actor = await loadTicketActor(req.user.id);
    const before = await ShowTicketService(ticketId, actor);
    assertTicketWork(actor, before);
    if (!media && quotedMsg && !await Message.findOne({
      where: { id: quotedMsg.id, ticketId: before.id }, attributes: ["id"]
    })) throw new AppError("ERR_INVALID_QUOTED_MESSAGE", 400);
    await waitForRateLimitSlot();
    if (before.whatsappId && !media?.mimetype.startsWith("audio/")) {
      const { typing } = await withTicketWork(req.user.id, ticketId, async current => {
        if (current.whatsappId !== before.whatsappId) throw new AppError("ERR_TICKET_CHANGED", 409);
        const wbot = getWbot(current.whatsappId);
        const jid = buildJidFromNumber(current.contact.number, current.isGroup || current.contact.isGroup);
        return { typing: simulateTyping(wbot, jid) };
      });
      await typing;
    }
    await randomDelay();
    if (before.unreadMessages) await waitForReadReceiptDelay();
    await withTicketWork(req.user.id, ticketId, async (ticket, transaction) => {
      if (ticket.whatsappId !== before.whatsappId) throw new AppError("ERR_TICKET_CHANGED", 409);
      if (media) await SendWhatsAppMedia({ media, ticket, transaction });
      else await SendWhatsAppMessage({ body, ticket, quotedMsg, transaction });
      if (ticket.unreadMessages) await SetTicketMessagesAsRead(ticket, transaction);
    });
  };
  try {
    if (medias?.length) {
      for (let i = 0; i < medias.length; i++) {
        if (i > 0) await randomDelay();
        await send(medias[i]);
      }
    } else {
      await send();
    }
  } finally {
    for (const media of medias || []) {
      await fs.unlink(media.path).catch(error => {
        if (error.code !== "ENOENT") logger.error({ err: error }, "Could not remove outbound upload");
      });
    }
  }

  return res.send();
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { messageId } = req.params;

  const record = await Message.findByPk(messageId, { attributes: ["ticketId"] });
  if (!record) throw new AppError("ERR_NO_MESSAGE_FOUND", 404);
  const message = await withTicketWork(req.user.id, record.ticketId, (ticket, transaction) =>
    DeleteWhatsAppMessage(messageId, ticket, transaction)
  );

  await publishMessageEvent(message, "update");

  return res.send();
};

export const markAsRead = async (req: Request, res: Response): Promise<Response> => {
  const { ticketId } = req.params;
  
  const pending = historyReceipts.get(historyReceiptKey(req.user.id, ticketId));
  if (pending) await pending;
  await withTicketWork(req.user.id, ticketId, SendReadReceiptService);
  return res.status(200).json({ message: "Messages marked as read" });
};

export const retryMedia = async (req: Request, res: Response): Promise<Response> => {
  const actor = await loadTicketActor(req.user.id);
  const message = await RetryFailedMediaService(req.params.messageId, actor);
  return res.json(publicMessage(message));
};

export const react = async (req: Request, res: Response): Promise<Response> => {
  return res.json(await sendWhatsAppReaction(req.user.id, req.params.messageId, req.body?.emoji));
};
