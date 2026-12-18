import { Transaction } from "sequelize";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";
import ShowTicketService from "../TicketServices/ShowTicketService";
import { loadTicketActor, TicketActor } from "../TicketServices/TicketAccess";

interface Request {
  ticketId: string;
  pageNumber?: string;
  userId: string | number;
}

interface Response {
  messages: Message[];
  ticket: Ticket;
  count: number;
  hasMore: boolean;
  actor: TicketActor;
}

const ListMessagesService = async ({
  pageNumber = "1",
  ticketId,
  userId
}: Request): Promise<Response> => Ticket.sequelize!.transaction({
  isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ
}, async transaction => {
  const actor = await loadTicketActor(userId, transaction);
  const ticket = await ShowTicketService(ticketId, actor, transaction);

  const limit = 20;
  const offset = limit * (+pageNumber - 1);

  const { count, rows: messages } = await Message.findAndCountAll({
    where: { ticketId },
    transaction,
    limit,
    include: [
      "contact",
      {
        model: Message,
        as: "quotedMsg",
        where: { ticketId },
        required: false,
        include: ["contact"]
      }
    ],
    offset,
    order: [["createdAt", "DESC"]]
  });

  const hasMore = count > offset + messages.length;

  return {
    messages: messages.reverse(),
    ticket,
    count,
    hasMore,
    actor
  };
});

export default ListMessagesService;
