import { Request, Response } from "express";

import SetTicketMessagesAsRead from "../helpers/SetTicketMessagesAsRead";
import { getIO } from "../libs/socket";
import Message from "../models/Message";

import ListMessagesService from "../services/MessageServices/ListMessagesService";
import ShowTicketService from "../services/TicketServices/ShowTicketService";
import DeleteWhatsAppMessage from "../services/WbotServices/DeleteWhatsAppMessage";
import SendWhatsAppMedia from "../services/WbotServices/SendWhatsAppMedia";
import SendWhatsAppMessage from "../services/WbotServices/SendWhatsAppMessage";
import { SendReadReceiptService } from "../services/WbotServices/SendReadReceiptService";
import RetryFailedMediaService from "../services/WbotServices/RetryFailedMediaService";
import { randomDelay } from "../helpers/antiBan";

type IndexQuery = {
  pageNumber: string;
};

type MessageData = {
  body: string;
  fromMe: boolean;
  read: boolean;
  quotedMsg?: Message;
};

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { ticketId } = req.params;
  const { pageNumber } = req.query as IndexQuery;

  const { count, messages, ticket, hasMore } = await ListMessagesService({
    pageNumber,
    ticketId
  });

  SetTicketMessagesAsRead(ticket);

  return res.json({ count, messages, ticket, hasMore });
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { body, quotedMsg }: MessageData = req.body;
  const medias = req.files as Express.Multer.File[];

  const ticket = res.locals.ticket;

  SetTicketMessagesAsRead(ticket);

  if (medias) {
    for (let i = 0; i < medias.length; i++) {
      if (i > 0) await randomDelay();
      await SendWhatsAppMedia({ media: medias[i], ticket });
    }
  } else {
    await SendWhatsAppMessage({ body, ticket, quotedMsg });
  }

  return res.send();
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { messageId } = req.params;

  const message = await DeleteWhatsAppMessage(messageId);

  const io = getIO();
  const room = message.ticketId.toString();
  io.to(room).emit("appMessage", {
    action: "update",
    message
  }, [room]);

  return res.send();
};

export const markAsRead = async (req: Request, res: Response): Promise<Response> => {
  const { ticketId } = req.params;
  
  try {
    await SendReadReceiptService(Number(ticketId));
    return res.status(200).json({ message: "Messages marked as read" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Failed to mark messages as read" });
  }
};

export const retryMedia = async (req: Request, res: Response): Promise<Response> => {
  const message = await RetryFailedMediaService(req.params.messageId, req.user.profile);
  return res.json(message);
};
