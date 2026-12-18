import { Transaction } from "sequelize";
import SetTicketMessagesAsRead from "../../../helpers/SetTicketMessagesAsRead";
import { getWbot } from "../../../libs/wbot";
import Message from "../../../models/Message";
import Ticket from "../../../models/Ticket";
import { SendReadReceiptService } from "../../../services/WbotServices/SendReadReceiptService";

jest.mock("../../../libs/wbot", () => ({ getWbot: jest.fn() }));
jest.mock("../../../libs/socket", () => ({ publishTicketEvent: jest.fn() }));

const readMessages = jest.fn().mockResolvedValue(undefined);
const transaction = { afterCommit: jest.fn() } as unknown as Transaction;

beforeEach(() => {
  jest.clearAllMocks();
  (getWbot as jest.Mock).mockReturnValue({ readMessages });
});
afterEach(() => jest.restoreAllMocks());

test.each([SendReadReceiptService, SetTicketMessagesAsRead])("group receipt from %p uses the sender instead of the group", async read => {
  const ticket = {
    id: 45, whatsappId: 3, isGroup: true,
    contact: { id: 10, number: "42-17@g.us", isGroup: true }, update: jest.fn()
  } as unknown as Ticket;
  const sender = { id: 11, number: "628500:3@c.us", isGroup: false };
  const groupMessage = { id: "group-note", contactId: sender.id, contact: sender, update: jest.fn() };
  const missingSender = { id: "no-sender", contactId: 10, contact: ticket.contact, update: jest.fn() };
  jest.spyOn(Message, "findAll").mockResolvedValue([groupMessage, missingSender] as unknown as Message[]);
  jest.spyOn(Message, "update").mockResolvedValue([2]);

  await read(ticket, transaction);

  expect(readMessages.mock.calls.reduce((keys, [batch]) => keys.concat(batch), [])).toEqual([{
    remoteJid: "42-17@g.us", id: "group-note", fromMe: false, participant: "628500@s.whatsapp.net"
  }]);
  if (read === SendReadReceiptService) {
    expect(missingSender.update).toHaveBeenCalledWith({ read: true }, { transaction });
  } else {
    expect(Message.update).toHaveBeenCalledWith({ read: true }, { where: { ticketId: ticket.id, read: false }, transaction });
    expect(ticket.update).toHaveBeenCalledWith({ unreadMessages: 0 }, { transaction });
  }
});

test.each([SendReadReceiptService, SetTicketMessagesAsRead])("direct receipt from %p does not need a participant", async read => {
  const ticket = { id: 45, whatsappId: 3, contact: { number: "628500" }, update: jest.fn() } as unknown as Ticket;
  jest.spyOn(Message, "findAll").mockResolvedValue([{ id: "direct-note", update: jest.fn() }] as unknown as Message[]);
  jest.spyOn(Message, "update").mockResolvedValue([1]);
  await read(ticket, transaction);
  expect(readMessages).toHaveBeenCalledWith([{ remoteJid: "628500@s.whatsapp.net", id: "direct-note", fromMe: false }]);
});
