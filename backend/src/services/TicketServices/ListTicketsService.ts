import { Op, fn, where, col, Filterable, literal } from "sequelize";
import { startOfDay, endOfDay, parseISO } from "date-fns";

import Ticket from "../../models/Ticket";
import Contact from "../../models/Contact";
import Queue from "../../models/Queue";
import { loadTicketActor, ticketVisibility } from "./TicketAccess";
import Whatsapp from "../../models/Whatsapp";

interface Request {
  searchParam?: string;
  pageNumber?: string;
  status?: string;
  date?: string;
  showAll?: string;
  userId: string;
  withUnreadMessages?: string;
  queueIds: number[];
}

interface Response {
  tickets: Ticket[];
  count: number;
  hasMore: boolean;
}

const ListTicketsService = async ({
  searchParam = "",
  pageNumber = "1",
  queueIds,
  status,
  date,
  showAll,
  userId,
  withUnreadMessages
}: Request): Promise<Response> => {
  const actor = await loadTicketActor(userId);
  const filters: NonNullable<Filterable["where"]>[] = [ticketVisibility(actor)];
  if (actor.profile === "admin" && showAll !== "true" && withUnreadMessages !== "true") {
    filters.push({ [Op.or]: [{ userId: actor.id }, { status: "pending" }] });
  }
  if (queueIds.length) {
    filters.push({ queueId: { [Op.or]: [{ [Op.in]: queueIds }, null] } });
  }

  const include = [
    {
      model: Contact,
      as: "contact",
      attributes: ["id", "name", "number", "profilePicUrl", "isGroup"]
    },
    {
      model: Queue,
      as: "queue",
      attributes: ["id", "name", "color"]
    },
    {
      model: Whatsapp,
      as: "whatsapp",
      attributes: ["name"]
    }
  ];

  if (status) filters.push({ status });

  if (searchParam) {
    const trimmedSearch = searchParam.trim();
    const sanitizedLower = trimmedSearch.toLocaleLowerCase();
    const numericSearch = trimmedSearch.replace(/[^0-9]/g, "");

    const searchConditions: NonNullable<Filterable["where"]>[] = [];
    if (sanitizedLower) {
      const pattern = `%${sanitizedLower}%`;
      searchConditions.push(
        where(fn("LOWER", col("contact.name")), Op.like, pattern),
        literal(`EXISTS (SELECT 1 FROM Messages AS matching WHERE matching.ticketId = Ticket.id AND LOWER(matching.body) LIKE ${Ticket.sequelize!.escape(pattern)})`)
      );
    }

    if (numericSearch) {
      searchConditions.push({
        "$contact.number$": { [Op.like]: `%${numericSearch}%` }
      });
    }

    if (searchConditions.length) {
      filters.push({ [Op.or]: searchConditions });
    }
  }

  if (date) {
    filters.push({ createdAt: { [Op.between]: [+startOfDay(parseISO(date)), +endOfDay(parseISO(date))] } });
  }

  if (withUnreadMessages === "true") {
    filters.push({ unreadMessages: { [Op.gt]: 0 }, status: { [Op.in]: ["open", "pending"] } });
  }

  const limit = 40;
  const offset = limit * (+pageNumber - 1);

  const { count, rows: tickets } = await Ticket.findAndCountAll({
    where: { [Op.and]: filters },
    include,
    limit,
    offset,
    order: [["updatedAt", "DESC"], ["id", "DESC"]]
  });

  const hasMore = count > offset + tickets.length;

  return {
    tickets,
    count,
    hasMore
  };
};

export default ListTicketsService;
