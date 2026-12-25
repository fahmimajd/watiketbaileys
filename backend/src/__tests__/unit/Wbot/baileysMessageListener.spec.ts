import { EventEmitter, once } from "events";
import { wireBaileysMessageListeners } from "../../../services/WbotServices/baileysMessageListener";
import CreateOrUpdateContactService from "../../../services/ContactServices/CreateOrUpdateContactService";
import FindOrCreateTicketService from "../../../services/TicketServices/FindOrCreateTicketService";
import CreateMessageService from "../../../services/MessageServices/CreateMessageService";
import { getBaileysModule } from "../../../libs/baileysLoader";
import SaveFailedMediaRecovery from "../../../services/WbotServices/SaveFailedMediaRecovery";
import Message from "../../../models/Message";
import Ticket from "../../../models/Ticket";
import Queue from "../../../models/Queue";
import { saveMediaToDisk } from "../../../services/WbotServices/baileysMessageListener";
import type { BaileysEventMap, WASocket, proto } from "@whiskeysockets/baileys";
import Whatsapp from "../../../models/Whatsapp";
import Setting from "../../../models/Setting";
import ShowWhatsAppService from "../../../services/WhatsappService/ShowWhatsAppService";
import ShowTicketService from "../../../services/TicketServices/ShowTicketService";
import { publishMessageEvent, publishTicketUpdate } from "../../../libs/socket";
import { receiveWhatsAppReaction } from "../../../services/WbotServices/WhatsAppReactions";

jest.mock("../../../services/WbotServices/WhatsAppReactions");

jest.mock("../../../services/ContactServices/CreateOrUpdateContactService");
jest.mock("../../../services/TicketServices/FindOrCreateTicketService");
jest.mock("../../../services/MessageServices/CreateMessageService");
jest.mock("../../../services/WbotServices/SaveFailedMediaRecovery");
jest.mock("../../../libs/baileysLoader");
jest.mock("../../../services/WhatsappService/ShowWhatsAppService");
jest.mock("../../../services/TicketServices/ShowTicketService");
jest.mock("../../../libs/socket", () => ({ publishMessageEvent: jest.fn(), publishTicketUpdate: jest.fn() }));
jest.mock("../../../utils/logger", () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock("@sentry/node", () => ({ captureException: jest.fn() }));
jest.mock("fs", () => ({
  ...jest.requireActual("fs"),
  writeFile: jest.fn((_path: string, _contents: Buffer, callback: (err: NodeJS.ErrnoException | null) => void) => callback(null)),
  unlink: jest.fn((_path: string, callback: (err: NodeJS.ErrnoException | null) => void) => callback(null))
}));

const contact = { id: 7, number: "6281234", profilePicUrl: "avatar" };
const ticket = { id: 88, status: "pending", contactId: 7, isGroup: false, update: jest.fn() };
const download = jest.fn();
let onMessages: (event: { messages: proto.IWebMessageInfo[] }) => Promise<void>;
let onMessageUpdates: (event: BaileysEventMap["messages.update"]) => Promise<void>;
const sendMessage = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  ticket.update.mockResolvedValue(ticket);
  (CreateOrUpdateContactService as jest.Mock).mockResolvedValue(contact);
  (FindOrCreateTicketService as jest.Mock).mockResolvedValue(ticket);
  jest.spyOn(Message, "count").mockResolvedValue(2);
  (getBaileysModule as jest.Mock).mockResolvedValue({
    downloadMediaMessage: download,
    normalizeMessageContent: (content?: { ephemeralMessage?: { message: unknown }; viewOnceMessage?: { message: unknown } }) =>
      content?.ephemeralMessage?.message || content?.viewOnceMessage?.message || content
  });
  const sock = {
    user: { id: "6289999@s.whatsapp.net" },
    sendMessage,
    ev: { on: (...event: ["messages.upsert", typeof onMessages] | ["messages.update", typeof onMessageUpdates]) => {
      if (event[0] === "messages.upsert") onMessages = event[1];
      if (event[0] === "messages.update") onMessageUpdates = event[1];
    } }
  };
  // The fixture supplies only the socket event and WhatsApp ID used by inbound messages.
  wireBaileysMessageListeners(sock as unknown as WASocket, { id: 3 } as Whatsapp);
});

afterEach(() => jest.restoreAllMocks());

const saveAck = (fromMe = true) => {
  const saved = { ack: 0, read: false };
  jest.spyOn(Message, "findByPk").mockImplementation(async () => ({
    fromMe,
    ...saved,
    update: async (values: Partial<typeof saved>) => { Object.assign(saved, values); }
  }) as unknown as Message);
  return saved;
};

const directKey = { id: "sent-message", remoteJid: "6281234@s.whatsapp.net", fromMe: true };

const outgoing = (status?: proto.WebMessageInfo.Status): proto.IWebMessageInfo => ({
  key: directKey,
  status,
  message: { conversation: "Synthetic outbound message" }
});

test("saves an outgoing read status already folded into the upsert", async () => {
  jest.spyOn(Ticket, "findOne").mockResolvedValue(ticket as unknown as Ticket);
  jest.spyOn(Message, "findByPk").mockResolvedValue(null);
  await onMessages({ messages: [outgoing(4)] });
  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({ ack: 3, read: true }) });
});

test("reconciles an early read receipt with a later delivery upsert", async () => {
  jest.spyOn(Ticket, "findOne").mockResolvedValue(ticket as unknown as Ticket);
  jest.spyOn(Message, "findByPk").mockResolvedValue(null);
  await onMessageUpdates([{ key: directKey, update: { status: 4 } }]);
  await onMessages({ messages: [outgoing(3)] });
  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({ ack: 3, read: true }) });
  expect(publishMessageEvent).not.toHaveBeenCalled();
});

test("does not overwrite a stored read with a replayed delivery upsert", async () => {
  jest.spyOn(Ticket, "findOne").mockResolvedValue(ticket as unknown as Ticket);
  jest.spyOn(Message, "findByPk").mockResolvedValue({ ack: 3 } as Message);
  await onMessages({ messages: [outgoing(3)] });
  expect((CreateMessageService as jest.Mock).mock.calls[0][0].messageData).not.toHaveProperty("ack");
});

test.each(["6281234@s.whatsapp.net", "123456@lid"])("preserves confirmed read state for %s despite late and duplicate receipts", async remoteJid => {
  const saved = saveAck();
  const key = { ...directKey, remoteJid };
  const report = (status: proto.WebMessageInfo.Status) => onMessageUpdates([{ key, update: { status } }]);

  await report(2);
  expect(saved).toEqual({ ack: 1, read: false });
  await report(3);
  expect(saved).toEqual({ ack: 2, read: false });
  await Promise.all([report(4), report(3), report(4)]);
  expect(saved).toEqual({ ack: 3, read: true });
  expect(publishMessageEvent).toHaveBeenCalledTimes(3);
  await report(5);
  expect(saved).toEqual({ ack: 4, read: true });
  expect(publishMessageEvent).toHaveBeenLastCalledWith(expect.objectContaining({ fromMe: true }), "update");
});

test.each(["123@g.us", "status@broadcast"])("does not promote %s status updates to read", async remoteJid => {
  const saved = saveAck();
  await onMessageUpdates([{ key: { ...directKey, remoteJid }, update: { status: 4 } }]);
  expect(saved).toEqual({ ack: 2, read: false });
});

test("ignores errors, pending states and unknown states", async () => {
  const saved = saveAck();
  await onMessageUpdates([0, 1, 6 as proto.WebMessageInfo.Status].map(status => ({
    key: directKey,
    update: { status }
  })));
  expect(saved).toEqual({ ack: 0, read: false });
  expect(publishMessageEvent).not.toHaveBeenCalled();
});

test("ignores read updates for incoming messages", async () => {
  const saved = saveAck(false);
  await onMessageUpdates([{ key: { ...directKey, fromMe: false }, update: { status: 4 } }]);
  expect(saved).toEqual({ ack: 0, read: false });
  expect(publishMessageEvent).not.toHaveBeenCalled();
});

test("ignores reaction envelopes in ordinary intake and applies buffered reactions after parent persistence", async () => {
  const key = { id: "original", remoteJid: "6281234@s.whatsapp.net", fromMe: false };
  const reaction = { key: { ...key, id: "reaction" }, text: "👍", senderTimestampMs: 100 };
  await onMessages({ messages: [
    { key: reaction.key, message: { ephemeralMessage: { message: { reactionMessage: { ...reaction, key } } } } },
    { key: reaction.key, message: { encReactionMessage: { targetMessageKey: key } } }
  ] });
  expect(CreateOrUpdateContactService).not.toHaveBeenCalled();
  expect(FindOrCreateTicketService).not.toHaveBeenCalled();
  expect(CreateMessageService).not.toHaveBeenCalled();
  expect(sendMessage).not.toHaveBeenCalled();

  const on = jest.fn();
  wireBaileysMessageListeners({ ev: { on }, sendMessage, user: { id: "6289999@s.whatsapp.net" } } as unknown as WASocket, { id: 3 } as Whatsapp);
  const handler = (name: string) => on.mock.calls.find(([event]) => event === name)![1];
  const gate = new EventEmitter();
  const started = once(gate, "started");
  (CreateMessageService as jest.Mock).mockImplementationOnce(async () => {
    const release = once(gate, "release");
    gate.emit("started");
    await release;
  });
  const write = handler("messages.upsert")({ messages: [{ key, message: { conversation: "Parent" }, reactions: [reaction] }] });
  await started;
  const inbound = handler("messages.reaction")([{ key, reaction: { ...reaction, key: { ...reaction.key, id: "other" } } }]);
  await Promise.resolve();
  expect(receiveWhatsAppReaction).not.toHaveBeenCalled();
  gate.emit("release");
  await Promise.all([write, inbound]);
  expect(CreateMessageService).toHaveBeenCalledTimes(1);
  expect(receiveWhatsAppReaction).toHaveBeenNthCalledWith(1, expect.anything(), 3, key, reaction);
  expect(receiveWhatsAppReaction).toHaveBeenCalledTimes(2);
});

test.each([
  ["pending", null, null, true],
  ["pending", null, 42, false],
  ["open", 21, null, false]
])("delayed intake checks current status %s, owner %s and queue %s", async (status, userId, queueId, routed) => {
  jest.spyOn(Message, "count").mockResolvedValue(1);
  jest.spyOn(Setting, "findAll").mockResolvedValue([]);
  (ShowWhatsAppService as jest.Mock).mockResolvedValue({ queues: [{ id: 11, greetingMessage: "Welcome" }] });
  (ShowTicketService as jest.Mock).mockResolvedValue({ id: ticket.id, queueId: 11 });
  const intake = { ...ticket, status, userId, queueId, whatsappId: 3 };
  const find = jest.spyOn(Ticket, "findByPk").mockResolvedValue(intake as unknown as Ticket);
  jest.spyOn(Queue, "findByPk").mockResolvedValue({ id: 11 } as Queue);
  const transaction = { LOCK: { UPDATE: "UPDATE", SHARE: "SHARE" } };
  const original = Object.getOwnPropertyDescriptor(Ticket, "sequelize");
  Object.defineProperty(Ticket, "sequelize", { configurable: true, value: { transaction: (work: Function) => work(transaction) } });
  let deferred!: () => Promise<void>;
  jest.spyOn(global, "setTimeout").mockImplementation(callback => { deferred = callback as typeof deferred; return 1; });
  sendMessage.mockResolvedValue(undefined);
  try {
    await onMessages({ messages: [photo({ conversation: "Hello" })] });
    await deferred();
    expect(find).toHaveBeenCalledWith(ticket.id, { transaction, lock: "UPDATE" });
    if (routed) {
      expect(intake.update).toHaveBeenCalledWith({ queueId: 11 }, { transaction });
      expect(sendMessage).toHaveBeenCalledWith("6281234@s.whatsapp.net", { text: "\u200eWelcome" });
      expect(publishTicketUpdate).toHaveBeenCalledWith({ id: ticket.id, queueId: 11 }, { status: "pending", userId: null, queueId: null });
    } else {
      expect(intake.update).not.toHaveBeenCalledWith(expect.objectContaining({ queueId: expect.any(Number) }), expect.anything());
      expect(sendMessage).not.toHaveBeenCalled();
      expect(publishTicketUpdate).not.toHaveBeenCalled();
    }
  } finally {
    if (original) Object.defineProperty(Ticket, "sequelize", original);
    else delete (Ticket as any).sequelize;
  }
});

const photo = (message: proto.IMessage): proto.IWebMessageInfo => ({
  key: { id: "photo-1", remoteJid: "6281234@s.whatsapp.net", fromMe: false },
  message
});

test("saves captioned image as image when media fetch succeeds after a transient failure", async () => {
  download.mockRejectedValueOnce(new Error("fetch failed")).mockResolvedValue(Buffer.from("photo"));
  await onMessages({ messages: [photo({ imageMessage: { mimetype: "image/jpeg", caption: "laporan" } })] });

  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({
    id: "photo-1", ticketId: 88, body: "laporan", mediaType: "image", mediaUrl: expect.stringMatching(/\.jpeg$/)
  }) });
});

test("keeps the Excel extension when saving a received document", async () => {
  download.mockResolvedValue(Buffer.from("spreadsheet"));
  await onMessages({ messages: [photo({ documentMessage: {
    mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileName: "laporan.xlsx"
  } })] });

  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({
    body: "laporan.xlsx", mediaType: "document", mediaUrl: expect.stringMatching(/\.xlsx$/)
  }) });
});

test("passes a usable logger for Baileys media reupload", async () => {
  download.mockImplementation((_message, _type, _options, ctx) => {
    ctx.logger.info({ key: { id: "photo-1" } }, "reupload requested");
    return Promise.resolve(Buffer.from("photo"));
  });
  await onMessages({ messages: [photo({ imageMessage: { mimetype: "image/jpeg" } })] });
  expect((CreateMessageService as jest.Mock).mock.calls[0][0].messageData.mediaUrl).toMatch(/\.jpeg$/);
});

test("keeps an undownloadable photo visible as a failed image instead of silently losing it", async () => {
  download.mockRejectedValue(new Error("fetch failed"));
  await onMessages({ messages: [photo({ imageMessage: { mimetype: "image/jpeg" } })] });

  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({
    id: "photo-1", mediaType: "image", body: expect.stringMatching(/gagal diunduh/i)
  }) });
});

test("retains only failed inbound photo recovery data after saving its message", async () => {
  download.mockRejectedValue(new Error("fetch failed"));
  const incoming = photo({ imageMessage: { mimetype: "image/jpeg", mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } });
  await onMessages({ messages: [incoming] });

  expect(SaveFailedMediaRecovery).toHaveBeenCalledWith(incoming);
  expect((CreateMessageService as jest.Mock).mock.calls[0][0].messageData).not.toHaveProperty("mediaRecovery");
});

test("aborting a media reupload removes its Baileys event listener", async () => {
  const ev = new EventEmitter();
  const abort = { aborted: false, onAbort: undefined as (() => void) | undefined };
  const sock = {
    ev,
    authState: { creds: { me: { id: "6289999@s.whatsapp.net" } } },
    sendNode: jest.fn().mockResolvedValue(undefined)
  } as unknown as WASocket;
  (getBaileysModule as jest.Mock).mockResolvedValue({
    downloadMediaMessage: download,
    assertMediaContent: (msg: proto.IMessage) => msg.imageMessage,
    encryptMediaRetryRequest: () => ({ tag: "receipt", attrs: {} })
  });
  download.mockImplementation((_message, _type, _options, ctx) => ctx.reuploadRequest(_message));
  const saving = saveMediaToDisk(sock, photo({ imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } }), abort);
  await new Promise(resolve => setImmediate(resolve));
  expect(ev.listenerCount("messages.media-update")).toBe(1);
  abort.aborted = true;
  abort.onAbort?.();
  expect(await saving).toMatchObject({ failed: true });
  expect(ev.listenerCount("messages.media-update")).toBe(0);
  expect(sock.sendNode).toHaveBeenCalledTimes(1);
});

test("reupload result updates the same media before saving", async () => {
  const ev = new EventEmitter();
  const signal = { aborted: false, onAbort: undefined as (() => void) | undefined };
  const sock = {
    ev,
    authState: { creds: { me: { id: "6289999@s.whatsapp.net" } } },
    sendNode: jest.fn().mockResolvedValue(undefined)
  } as unknown as WASocket;
  const incoming = photo({ imageMessage: { mimetype: "image/jpeg", mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } });
  (getBaileysModule as jest.Mock).mockResolvedValue({
    downloadMediaMessage: download,
    assertMediaContent: (msg: proto.IMessage) => msg.imageMessage,
    encryptMediaRetryRequest: () => ({ tag: "receipt", attrs: {} }),
    decryptMediaRetryData: () => ({ result: 0, directPath: "/new-photo" }),
    getUrlFromDirectPath: (path: string) => `https://mmg.whatsapp.net${path}`,
    proto: { MediaRetryNotification: { ResultType: { SUCCESS: 0 } } }
  });
  download.mockImplementation(async (message, _type, _options, ctx) => {
    await ctx.reuploadRequest(message);
    return Buffer.from("photo");
  });
  const saving = saveMediaToDisk(sock, incoming, signal);
  await new Promise(resolve => setImmediate(resolve));
  ev.emit("messages.media-update", [{ key: incoming.key, media: { ciphertext: Buffer.from("cipher"), iv: Buffer.from("iv") } }]);
  expect(await saving).toMatchObject({ filename: expect.stringMatching(/\.jpeg$/) });
  expect(incoming.message?.imageMessage?.directPath).toBe("/new-photo");
  expect(incoming.message?.imageMessage?.url).toBe("https://mmg.whatsapp.net/new-photo");
  expect(ev.listenerCount("messages.media-update")).toBe(0);
});


test("does not persist a late media download after retry timeout", async () => {
  let complete!: (value: Buffer) => void;
  download.mockReturnValue(new Promise(resolve => { complete = resolve; }));
  const signal = { aborted: false };
  const saving = saveMediaToDisk({} as WASocket, photo({ imageMessage: { mimetype: "image/jpeg" } }), signal);
  await Promise.resolve();
  signal.aborted = true;
  complete(Buffer.from("photo"));
  expect(await saving).toMatchObject({ failed: true });
  expect(require("fs").writeFile).not.toHaveBeenCalled();
});

test("removes an in-progress media write when retry expires", async () => {
  let finishWrite!: (err: NodeJS.ErrnoException | null) => void;
  (require("fs").writeFile as jest.Mock).mockImplementationOnce((_path, _contents, callback) => { finishWrite = callback; });
  download.mockResolvedValue(Buffer.from("photo"));
  const signal = { aborted: false };
  const saving = saveMediaToDisk({} as WASocket, photo({ imageMessage: { mimetype: "image/jpeg" } }), signal);
  await new Promise(resolve => setImmediate(resolve));
  expect(require("fs").writeFile).toHaveBeenCalledTimes(1);
  signal.aborted = true;
  finishWrite(null);
  expect(await saving).toMatchObject({ failed: true });
  expect(require("fs").unlink).toHaveBeenCalledWith(expect.stringMatching(/\.jpeg$/), expect.any(Function));
});
test("recognizes an ephemeral image with a caption as media", async () => {
  download.mockResolvedValue(Buffer.from("photo"));
  await onMessages({ messages: [photo({ ephemeralMessage: { message: { imageMessage: { mimetype: "image/jpeg", caption: "laporan" } } } })] });

  expect(CreateMessageService).toHaveBeenCalledWith({ messageData: expect.objectContaining({
    body: "laporan", mediaType: "image", mediaUrl: expect.stringMatching(/\.jpeg$/)
  }) });
});

test("does not name an outgoing recipient after the WhatsApp account", async () => {
  (jest.spyOn(Ticket, "findOne") as jest.Mock).mockResolvedValue(null);
  await onMessages({ messages: [{
    key: { id: "self-1", remoteJid: "6281234@s.whatsapp.net", fromMe: true },
    pushName: "Lawet Kebumen Pendaftaran Penduduk",
    message: { conversation: "pesan keluar" }
  }] });

  expect(CreateOrUpdateContactService).toHaveBeenCalledWith(expect.objectContaining({
    name: "6281234", number: "6281234", extraInfo: []
  }));
});

test("resolves a LID-only replay to the phone contact before assigning a ticket", async () => {
  const mappings = jest.fn().mockResolvedValue({ "276605188452512_reverse": "628813915010" });
  const sock = {
    user: { id: "6289999@s.whatsapp.net" },
    authState: { keys: { get: mappings } },
    ev: { on: (name: string, listener: typeof onMessages) => {
      if (name === "messages.upsert") onMessages = listener;
    } }
  } as unknown as WASocket;
  wireBaileysMessageListeners(sock, { id: 3 } as Whatsapp);
  const message = {
    key: { id: "same-message", remoteJid: "276605188452512@lid", fromMe: false },
    message: { conversation: "laporan" }
  } as proto.IWebMessageInfo;

  await onMessages({ messages: [message] });
  await onMessages({ messages: [{
    ...message, key: { id: "same-message", remoteJid: "276605188452512@lid", fromMe: false,
      remoteJidAlt: "628813915010@s.whatsapp.net" } as any
  }] });

  expect(mappings).toHaveBeenCalledWith("lid-mapping", ["276605188452512_reverse"]);
  expect((CreateOrUpdateContactService as jest.Mock).mock.calls.map(([data]) => data.number))
    .toEqual(["628813915010", "628813915010"]);
  expect(FindOrCreateTicketService).toHaveBeenCalledTimes(2);
  expect((CreateMessageService as jest.Mock).mock.calls.map(([data]) => data.messageData.ticketId))
    .toEqual([88, 88]);
});

