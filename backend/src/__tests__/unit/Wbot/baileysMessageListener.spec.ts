import { EventEmitter } from "events";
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
import type { WASocket, proto } from "@whiskeysockets/baileys";
import Whatsapp from "../../../models/Whatsapp";
import Setting from "../../../models/Setting";
import ShowWhatsAppService from "../../../services/WhatsappService/ShowWhatsAppService";
import ShowTicketService from "../../../services/TicketServices/ShowTicketService";
import { publishTicketUpdate } from "../../../libs/socket";

jest.mock("../../../services/ContactServices/CreateOrUpdateContactService");
jest.mock("../../../services/TicketServices/FindOrCreateTicketService");
jest.mock("../../../services/MessageServices/CreateMessageService");
jest.mock("../../../services/WbotServices/SaveFailedMediaRecovery");
jest.mock("../../../libs/baileysLoader");
jest.mock("../../../services/WhatsappService/ShowWhatsAppService");
jest.mock("../../../services/TicketServices/ShowTicketService");
jest.mock("../../../libs/socket", () => ({ publishTicketUpdate: jest.fn() }));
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
const sendMessage = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  ticket.update.mockResolvedValue(ticket);
  (CreateOrUpdateContactService as jest.Mock).mockResolvedValue(contact);
  (FindOrCreateTicketService as jest.Mock).mockResolvedValue(ticket);
  jest.spyOn(Message, "count").mockResolvedValue(2);
  (getBaileysModule as jest.Mock).mockResolvedValue({
    downloadMediaMessage: download,
    normalizeMessageContent: (content: { ephemeralMessage?: { message: unknown }; viewOnceMessage?: { message: unknown } }) =>
      content.ephemeralMessage?.message || content.viewOnceMessage?.message || content
  });
  const sock = {
    user: { id: "6289999@s.whatsapp.net" },
    sendMessage,
    ev: { on: (name: string, listener: any) => {
      if (name === "messages.upsert") onMessages = listener;
    } }
  };
  // The fixture supplies only the socket event and WhatsApp ID used by inbound messages.
  wireBaileysMessageListeners(sock as unknown as WASocket, { id: 3 } as Whatsapp);
});

afterEach(() => jest.restoreAllMocks());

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

