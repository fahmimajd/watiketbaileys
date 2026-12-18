import AppError from "../errors/AppError";
import { getWbot } from "../libs/wbot";
import Ticket from "../models/Ticket";

const GetTicketWbot = (ticket: Ticket) => {
  if (!ticket.whatsappId) throw new AppError("ERR_WAPP_NOT_INITIALIZED", 409);
  return getWbot(ticket.whatsappId);
};

export default GetTicketWbot;
