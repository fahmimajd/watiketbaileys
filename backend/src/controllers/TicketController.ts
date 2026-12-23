import { Request, Response } from "express";
import { publishTicketEvent, publishTicketUpdate } from "../libs/socket";

import CreateTicketService from "../services/TicketServices/CreateTicketService";
import DeleteTicketService from "../services/TicketServices/DeleteTicketService";
import ListTicketsService from "../services/TicketServices/ListTicketsService";
import ShowTicketService from "../services/TicketServices/ShowTicketService";
import UpdateTicketService from "../services/TicketServices/UpdateTicketService";
import SendWhatsAppMessage from "../services/WbotServices/SendWhatsAppMessage";
import ShowWhatsAppService from "../services/WhatsappService/ShowWhatsAppService";
import { canReadTicket, loadTicketActor } from "../services/TicketServices/TicketAccess";
import AppError from "../errors/AppError";
import Ticket from "../models/Ticket";
import { randomDelay, waitForRateLimitSlot } from "../helpers/antiBan";
import { logger } from "../utils/logger";

type IndexQuery = {
  searchParam: string;
  pageNumber: string;
  status: string;
  date: string;
  showAll: string;
  withUnreadMessages: string;
  queueIds: string;
};

interface TicketData {
  contactId: number;
  status: string;
  queueId: number;
  userId: number;
}

export const index = async (req: Request, res: Response): Promise<Response> => {
  const {
    pageNumber,
    status,
    date,
    searchParam,
    showAll,
    queueIds: queueIdsStringified,
    withUnreadMessages
  } = req.query as IndexQuery;

  const userId = req.user.id;

  let queueIds: number[] = [];

  if (queueIdsStringified !== undefined) {
    try {
      const parsed = JSON.parse(queueIdsStringified);
      if (!Array.isArray(parsed) || !parsed.every(id => Number.isSafeInteger(id) && id > 0)) {
        throw new Error();
      }
      queueIds = parsed;
    } catch {
      throw new AppError("ERR_INVALID_QUEUE_IDS", 400);
    }
  }

  const { tickets, count, hasMore } = await ListTicketsService({
    searchParam,
    pageNumber,
    status,
    date,
    showAll,
    userId,
    queueIds,
    withUnreadMessages
  });

  return res.status(200).json({ tickets, count, hasMore });
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { contactId, status, userId, queueId }: TicketData = req.body;
  const { ticket, previous } = await CreateTicketService({ contactId, status, userId, queueId, actorId: req.user.id });

  await publishTicketUpdate(ticket, previous);

  return res.status(200).json(ticket);
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  const { ticketId } = req.params;

  const ticket = await ShowTicketService(ticketId, await loadTicketActor(req.user.id));

  return res.status(200).json(ticket);
};

export const update = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { ticketId } = req.params;
  const ticketData: TicketData = req.body;
  const { ticket, closed } = await UpdateTicketService({ ticketData, ticketId, actorId: req.user.id });

  if (closed && ticket.whatsappId) {
    try {
      const { farewellMessage } = await ShowWhatsAppService(ticket.whatsappId);
      if (farewellMessage) {
        await waitForRateLimitSlot();
        await randomDelay();
        await Ticket.sequelize!.transaction(async transaction => {
          const current = await Ticket.findByPk(ticket.id, { transaction, lock: transaction.LOCK.UPDATE });
          if (current?.status !== "closed" || current.updatedAt.getTime() !== ticket.updatedAt.getTime() ||
              current.whatsappId !== ticket.whatsappId) return;
          await SendWhatsAppMessage({ body: farewellMessage, ticket, transaction });
        });
      }
    } catch (err) {
      logger.error({ err, ticketId }, "Farewell could not be sent after ticket closed");
    }
  }

  const reader = await loadTicketActor(req.user.id);
  if (!canReadTicket(reader, ticket)) return res.status(200).json({ id: ticket.id });
  const current = await ShowTicketService(ticket.id, reader).catch(err => {
    if (err instanceof AppError && err.statusCode === 404) return null;
    throw err;
  });
  return res.status(200).json(current ?? { id: ticket.id });
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { ticketId } = req.params;
  const ticket = await DeleteTicketService(ticketId, req.user.id);

  await publishTicketEvent(ticket.id, "ticket", { action: "delete", ticketId: ticket.id }, [], ticket);

  return res.status(200).json({ message: "ticket deleted" });
};
