import type { WASocket } from "@whiskeysockets/baileys";
import Message from "../../../models/Message";
import Ticket from "../../../models/Ticket";
import GetTicketWbot from "../../../helpers/GetTicketWbot";
import ShowTicketService from "../../../services/TicketServices/ShowTicketService";
import { loadTicketActor } from "../../../services/TicketServices/TicketAccess";
import { publishTicketEvent } from "../../../libs/socket";
import { receiveWhatsAppReaction, sendWhatsAppReaction } from "../../../services/WbotServices/WhatsAppReactions";
import { publicMessage } from "../../../services/MessageServices/MessageReactionView";

jest.mock("../../../helpers/GetTicketWbot");
jest.mock("../../../services/TicketServices/ShowTicketService");
jest.mock("../../../services/TicketServices/TicketAccess", () => ({
  ...jest.requireActual("../../../services/TicketServices/TicketAccess"), loadTicketActor: jest.fn()
}));
jest.mock("../../../libs/socket", () => ({ publishTicketEvent: jest.fn() }));

const target = { id: "original", remoteJid: "123@g.us", fromMe: false, participant: "900@lid" };
const send = jest.fn();
const sock = { sendMessage: send, authState: { keys: { get: async () => ({ "900_reverse": "100", "901_reverse": "101" }) } } } as unknown as WASocket;
const ticket = { id: 12, whatsappId: 3, userId: 21, queueId: 9, status: "open", isGroup: true, contact: { number: "123", isGroup: true } };
let row: Message;
let current: typeof ticket;
let persisted: Pick<Message, "reactionState">;
const transaction = { LOCK: { UPDATE: "UPDATE" } };

beforeEach(() => {
  jest.clearAllMocks();
  (GetTicketWbot as jest.Mock).mockReturnValue(sock);
  (loadTicketActor as jest.Mock).mockResolvedValue({ id: 21, profile: "user", queueIds: [9] });
  send.mockImplementation(async () => ({ key: { id: `own-outbound-${send.mock.calls.length}` } }));
  current = { ...ticket };
  persisted = { reactionState: null };
  row = {
    id: target.id, ticketId: ticket.id, fromMe: false,
    whatsappKey: { whatsappId: 3, remoteJid: target.remoteJid, participant: target.participant },
    get reactionState() { return persisted.reactionState; },
    update: async (values: Partial<typeof persisted>) => { Object.assign(persisted, values); }
  } as unknown as Message;
  const database = { transaction: (work: Function) => work(transaction) };
  Object.defineProperty(Ticket, "sequelize", { configurable: true, value: database });
  Object.defineProperty(Message, "sequelize", { configurable: true, value: database });
  jest.spyOn(Ticket, "findByPk").mockImplementation(async () => current as unknown as Ticket);
  jest.spyOn(Message, "findByPk").mockResolvedValue(row);
  jest.spyOn(Message, "findOne").mockResolvedValue(row);
  (ShowTicketService as jest.Mock).mockImplementation(async () => current);
});

afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(Ticket, "sequelize");
  Reflect.deleteProperty(Message, "sequelize");
});

const receive = (id: string, actor: string, text: string, senderTimestampMs: number, whatsappId = 3) =>
  receiveWhatsAppReaction(sock, whatsappId, target, {
    key: { id, remoteJid: target.remoteJid, fromMe: false, participant: actor }, text, senderTimestampMs
  });

it("persists replacement and removal separately for each actor, including PN/LID aliases on resolved tickets", async () => {
  current.status = "closed";
  await receive("a", "901@lid", "👍", 100);
  await receive("b", "102@s.whatsapp.net", "👍", 101);
  await receive("c", "101:2@s.whatsapp.net", "❤️", 102);
  expect(publishTicketEvent).toHaveBeenLastCalledWith(12, "appMessage", {
    action: "update", reactionsOnly: true, message: { id: "original", ticketId: 12, reactionVersion: 3, reactions: [
      { emoji: "❤️", count: 1, fromMe: false }, { emoji: "👍", count: 1, fromMe: false }
    ] }
  }, ["12"]);
  await receive("d", "901@lid", "", 103);
  await receive("c", "901@lid", "❤️", 102);
  await receive("d", "101@s.whatsapp.net", "", 103);
  await receive("e", "102@s.whatsapp.net", "😮", 104, 4);
  expect(publishTicketEvent).toHaveBeenCalledTimes(4);
  expect(publishTicketEvent).toHaveBeenLastCalledWith(12, "appMessage", {
    action: "update", reactionsOnly: true, message: { id: "original", ticketId: 12, reactionVersion: 4, reactions: [
      { emoji: "👍", count: 1, fromMe: false }
    ] }
  }, ["12"]);
  expect(current).toEqual({ ...ticket, status: "closed" });
});

it("sends against the original group key and leaves one account reaction after a WhatsApp echo", async () => {
  const first = await sendWhatsAppReaction(21, target.id, "👍");
  expect(send).toHaveBeenCalledWith("123@g.us", { react: { text: "👍", key: target, senderTimestampMs: expect.any(Number) } });
  const [{ react }] = send.mock.calls.map(([, payload]) => payload);
  await receiveWhatsAppReaction(sock, 3, target, { text: "👍", senderTimestampMs: react.senderTimestampMs,
    key: { remoteJid: target.remoteJid, id: "own-outbound-1", fromMe: true } });
  expect(first.reactions).toEqual([{ emoji: "👍", count: 1, fromMe: true }]);
  expect((await sendWhatsAppReaction(21, target.id, "❤️")).reactions).toEqual([{ emoji: "❤️", count: 1, fromMe: true }]);
  expect((await sendWhatsAppReaction(21, target.id, "")).reactions).toEqual([]);
  expect(send).toHaveBeenLastCalledWith("123@g.us", { react: { text: "", key: target, senderTimestampMs: expect.any(Number) } });
  expect(publishTicketEvent).toHaveBeenCalledTimes(3);
});

it("does not send on malformed input, an unreadable ticket, or a closed ticket even for admin", async () => {
  for (const value of [undefined, null, {}, "text", "👍❤️", "👍\n", "1", "1️"]) {
    await expect(sendWhatsAppReaction(21, target.id, value)).rejects.toMatchObject({ statusCode: 400 });
  }
  current.userId = 22;
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ statusCode: 404 });
  current.status = "closed";
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ statusCode: 403 });
  (loadTicketActor as jest.Mock).mockResolvedValue({ id: 21, profile: "admin", queueIds: [] });
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ statusCode: 403 });
  current.status = "open";
  current.whatsappId = 4;
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ statusCode: 409 });
  expect(send).not.toHaveBeenCalled();
  expect(publishTicketEvent).not.toHaveBeenCalled();
});

it("does not guess legacy keys or save failed outbound reactions", async () => {
  const stored = row.whatsappKey;
  row.whatsappKey = null;
  await receive("a", "901@lid", "👍", 100);
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ statusCode: 409 });
  expect(send).not.toHaveBeenCalled();
  row.whatsappKey = stored;
  send.mockRejectedValueOnce(new Error("disconnected"));
  await expect(sendWhatsAppReaction(21, target.id, "👍")).rejects.toMatchObject({ message: "ERR_SENDING_REACTION" });
  expect(persisted.reactionState).toBeNull();
  expect(publishTicketEvent).not.toHaveBeenCalled();
});

it("checks the original direct chat and keeps peer and account reactions separate", async () => {
  const remoteJid = "101@lid";
  const remoteJidAlt = "101@s.whatsapp.net";
  row.whatsappKey = { whatsappId: 3, remoteJid, remoteJidAlt };
  const key = { id: target.id, remoteJid, fromMe: false };
  await receiveWhatsAppReaction(sock, 3, key, {
    key: { id: "wrong-chat", remoteJid: "102@s.whatsapp.net" }, text: "😂", senderTimestampMs: 100
  });
  expect(persisted.reactionState).toBeNull();
  await receiveWhatsAppReaction(sock, 3, key, {
    key: { id: "on-peer", remoteJid: remoteJidAlt }, text: "😂", senderTimestampMs: 101
  });
  expect((await sendWhatsAppReaction(21, target.id, "😂")).reactions).toEqual([{ emoji: "😂", count: 2, fromMe: true }]);
  expect(send).toHaveBeenCalledWith(remoteJid, { react: { text: "😂", key, senderTimestampMs: expect.any(Number) } });
});

it("returns only display data and a public revision, including when history contains a quote", async () => {
  await sendWhatsAppReaction(21, target.id, "👍");
  const fields = { id: row.id, ticketId: row.ticketId, body: "Message", whatsappKey: row.whatsappKey, reactionState: row.reactionState };
  const snapshot = { ...fields, quotedMsg: { ...fields, id: "quoted" } };
  const message = { ...snapshot, toJSON: () => snapshot } as unknown as Message;
  expect(publicMessage(message, 3)).toEqual({
    id: row.id, ticketId: row.ticketId, body: "Message", canReact: true,
    quotedMsg: { id: "quoted", ticketId: row.ticketId, body: "Message" },
    reactionVersion: 1, reactions: [{ emoji: "👍", count: 1, fromMe: true }]
  });
  expect(publicMessage(message, 4).canReact).toBe(false);
});
