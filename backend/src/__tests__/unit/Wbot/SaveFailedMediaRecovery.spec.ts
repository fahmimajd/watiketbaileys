import { randomBytes } from "crypto";
import SaveFailedMediaRecovery, { decryptFailedMediaRecovery } from "../../../services/WbotServices/SaveFailedMediaRecovery";
import FailedMediaRecovery from "../../../models/FailedMediaRecovery";
import RetryFailedMediaService from "../../../services/WbotServices/RetryFailedMediaService";
import Message from "../../../models/Message";
import Ticket from "../../../models/Ticket";
import * as ticketAccess from "../../../services/TicketServices/TicketAccess";
import { getWbot } from "../../../libs/wbot-baileys";
import { saveMediaToDisk } from "../../../services/WbotServices/baileysMessageListener";

jest.mock("../../../libs/wbot-baileys", () => ({ getWbot: jest.fn() }));
jest.mock("../../../services/WbotServices/baileysMessageListener", () => ({ saveMediaToDisk: jest.fn() }));
jest.mock("fs", () => ({ ...jest.requireActual("fs"), unlink: jest.fn((_path, callback) => callback(null)) }));
jest.mock("../../../libs/socket", () => ({ publishMessageEvent: jest.fn() }));
import type { proto } from "@whiskeysockets/baileys";
import { cleanupExpiredFailedMediaRecovery } from "../../../services/WbotServices/SaveFailedMediaRecovery";

const ticketSequelize = Object.getOwnPropertyDescriptor(Ticket, "sequelize");
beforeEach(() => {
  jest.clearAllMocks();
  Object.defineProperty(Ticket, "sequelize", { configurable: true, value: {
    transaction: (work: Function) => work({ LOCK: { UPDATE: "UPDATE" } })
  } });
  jest.spyOn(ticketAccess, "lockTicketAccounts").mockResolvedValue(undefined);
  process.env.MEDIA_RECOVERY_KEY = randomBytes(32).toString("base64");
  jest.spyOn(FailedMediaRecovery, "upsert").mockResolvedValue(undefined as any);
});
afterEach(() => {
  delete process.env.MEDIA_RECOVERY_KEY;
  jest.restoreAllMocks();
  if (ticketSequelize) Object.defineProperty(Ticket, "sequelize", ticketSequelize);
  else Reflect.deleteProperty(Ticket, "sequelize");
});

test("encrypts only downloadable media fields and restores the message key", async () => {
  const original: proto.IWebMessageInfo = {
    key: { id: "photo-1", remoteJid: "123@s.whatsapp.net", fromMe: false },
    message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo", caption: "private caption", jpegThumbnail: Buffer.from("thumbnail"), mimetype: "image/jpeg" } }
  };
  await SaveFailedMediaRecovery(original);
  const values = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0];
  expect(values.messageId).toBe("photo-1");
  expect(values.payload).not.toContain("private caption");
  expect(values.payload).not.toContain("example.test");
  expect(values.expiresAt.getTime()).toBeGreaterThan(Date.now());
  const recovered = decryptFailedMediaRecovery(values.payload);
  expect(recovered.key).toEqual(original.key);
  expect(recovered.message?.imageMessage?.mediaKey).toEqual(Buffer.from("secret"));
  expect(recovered.message?.imageMessage?.url).toBe("https://example.test/photo");
  expect(recovered.message?.imageMessage?.caption).toBeFalsy();
});

test("refuses to store recovery metadata without a configured encryption key", async () => {
  delete process.env.MEDIA_RECOVERY_KEY;
  await expect(SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } })).rejects.toThrow("MEDIA_RECOVERY_KEY");
  expect(FailedMediaRecovery.upsert).not.toHaveBeenCalled();
});

test("direct-path-only media remains downloadable by Baileys", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), directPath: "/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  const media = decryptFailedMediaRecovery(payload).message?.imageMessage;
  expect(media?.directPath).toBe("/photo");
  expect(media).toHaveProperty("url");
});

const admin = { id: 1, profile: "admin", queueIds: [] };
const operator = { id: 21, profile: "user", queueIds: [11] };
const failedMessage = {
  id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image",
  body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]"
};

test.each([
  { actor: admin, status: "open", userId: 22, queueId: 12, revoked: false },
  { actor: operator, status: "open", userId: 21, queueId: 11, revoked: false },
  { actor: operator, status: "pending", userId: null, queueId: 11, revoked: false },
  { actor: operator, status: "closed", userId: 22, queueId: 11, revoked: false },
  { actor: operator, status: "open", userId: 21, queueId: 11, revoked: true }
])("repair on $status ticket as $actor.profile (access revoked: $revoked)", async ({ actor, revoked, ...ticket }) => {
  const original: proto.IWebMessageInfo = { key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } };
  await SaveFailedMediaRecovery(original);
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  const destroy = jest.fn().mockResolvedValue(undefined);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000), destroy } as any);
  const repaired = { id: "photo-1", mediaUrl: "https://example.test/recovered.jpeg", body: "recovered.jpeg" };
  jest.spyOn(Message, "findByPk").mockResolvedValueOnce(failedMessage as unknown as Message).mockResolvedValueOnce(repaired as unknown as Message);
  const current = { id: 88, whatsappId: 3, ...ticket } as unknown as Ticket;
  jest.spyOn(Ticket, "findByPk").mockResolvedValue(current).mockResolvedValueOnce(current).mockResolvedValueOnce(
    revoked ? { ...current, userId: 22 } as Ticket : current
  );
  jest.spyOn(ticketAccess, "findTicketActor").mockResolvedValue(actor);
  jest.spyOn(Message, "update").mockResolvedValue([1]);
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ filename: "recovered.jpeg", mediaType: "image" });

  const retry = RetryFailedMediaService("photo-1", actor);
  if (revoked) {
    await expect(retry).rejects.toMatchObject({ message: "MEDIA_RETRY_NOT_AVAILABLE", statusCode: 404 });
    expect(Message.update).not.toHaveBeenCalled();
    expect(destroy).not.toHaveBeenCalled();
    expect(require("fs").unlink).toHaveBeenCalledWith(expect.stringMatching(/recovered\.jpeg$/), expect.any(Function));
    return;
  }
  await expect(retry).resolves.toBe(repaired);
  expect(Message.update).toHaveBeenCalledWith(expect.objectContaining({ mediaUrl: "recovered.jpeg" }), expect.objectContaining({ where: expect.objectContaining({ id: "photo-1", ticketId: 88 }) }));
  expect((saveMediaToDisk as jest.Mock).mock.calls[0][1].key.id).toBe("photo-1");
  expect(destroy).toHaveBeenCalledTimes(1);
});

test.each([
  { status: "open", userId: 22, queueId: 11 },
  { status: "closed", userId: 22, queueId: 12 }
])("operator cannot retry a $status ticket outside their scope", async ticket => {
  jest.spyOn(Message, "findByPk").mockResolvedValue(failedMessage as unknown as Message);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, ...ticket } as unknown as Ticket);
  const recovery = jest.spyOn(FailedMediaRecovery, "findByPk");
  await expect(RetryFailedMediaService("photo-1", operator)).rejects.toMatchObject({ message: "MEDIA_RETRY_NOT_AVAILABLE", statusCode: 404 });
  expect(recovery).not.toHaveBeenCalled();
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("missing metadata never starts another download", async () => {
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88 } as Ticket);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue(null as any);
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 404 });
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("metadata for another message is refused without changing a ticket", async () => {
  await SaveFailedMediaRecovery({ key: { id: "other", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  const update = jest.spyOn(Message, "update");
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 404 });
  expect(update).not.toHaveBeenCalled();
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("failed metadata cleanup does not report a repaired message as failed", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000), destroy: jest.fn().mockRejectedValue(new Error("cleanup unavailable")) } as any);
  const repaired = { id: "photo-1", mediaUrl: "https://example.test/recovered.jpeg", body: "recovered.jpeg" };
  jest.spyOn(Message, "findByPk").mockResolvedValueOnce({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any).mockResolvedValueOnce(repaired as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  jest.spyOn(Message, "update").mockResolvedValue([1] as any);
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ filename: "recovered.jpeg", mediaType: "image" });
  jest.spyOn(ticketAccess, "findTicketActor").mockResolvedValue(admin);
  expect(await RetryFailedMediaService("photo-1", admin)).toBe(repaired);
});

test("download failure leaves the existing placeholder unchanged", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  const update = jest.spyOn(Message, "update");
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ failed: true, filename: "" });
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 502 });
  expect(update).not.toHaveBeenCalled();
});

test("a competing update prevents replacement and removes the newly downloaded file", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  jest.spyOn(Message, "update").mockResolvedValue([0] as any);
  jest.spyOn(ticketAccess, "findTicketActor").mockResolvedValue(admin);
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ filename: "recovered.jpeg", mediaType: "image" });
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 409 });
  expect(require("fs").unlink).toHaveBeenCalledWith(expect.stringMatching(/recovered\.jpeg$/), expect.any(Function));
});

test("parallel retries for one message do not start a second download", async () => {
  let entered!: () => void;
  let finish!: (value: null) => void;
  const waiting = new Promise<void>(resolve => { entered = resolve; });
  const held = new Promise<null>(resolve => { finish = resolve; });
  jest.spyOn(Message, "findByPk").mockResolvedValue(failedMessage as unknown as Message);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, status: "open", userId: 21 } as Ticket);
  const recovery = jest.spyOn(FailedMediaRecovery, "findByPk").mockImplementation(() => {
    entered();
    return held;
  });
  const first = RetryFailedMediaService("photo-1", operator);
  await waiting;
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 409 });
  await expect(RetryFailedMediaService("photo-1", { ...operator, id: 22 })).rejects.toMatchObject({ message: "MEDIA_RETRY_NOT_AVAILABLE", statusCode: 404 });
  expect(recovery).toHaveBeenCalledTimes(1);
  finish(null);
  await expect(first).rejects.toMatchObject({ statusCode: 404 });
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("timeout aborts pending download before any message update", async () => {
  jest.useFakeTimers();
  try {
    await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
    const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
    jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
    jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
    jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
    const update = jest.spyOn(Message, "update");
    (getWbot as jest.Mock).mockReturnValue({});
    (saveMediaToDisk as jest.Mock).mockReturnValue(new Promise(() => undefined));
    const retry = RetryFailedMediaService("photo-1", admin);
    const result = expect(retry).rejects.toMatchObject({ statusCode: 504 });
    for (let i = 0; i < 12; i++) await Promise.resolve();
    expect(saveMediaToDisk).toHaveBeenCalledTimes(1);
    const signal = (saveMediaToDisk as jest.Mock).mock.calls[0][2];
    jest.advanceTimersByTime(30000);
    await result;
    expect(signal.aborted).toBe(true);
    expect(update).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

test("expired recovery metadata is removed before any download", async () => {
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88 } as Ticket);
  const destroy = jest.fn().mockResolvedValue(undefined);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ expiresAt: new Date(Date.now() - 1000), destroy } as any);
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 410 });
  expect(destroy).toHaveBeenCalledTimes(1);
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("download finishing after metadata expiry does not repair the message", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  const expiresAt = new Date(Date.now() + 60000);
  const destroy = jest.fn().mockResolvedValue(undefined);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt, destroy } as any);
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  const update = jest.spyOn(Message, "update");
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockImplementation(async () => {
    jest.spyOn(Date, "now").mockReturnValue(expiresAt.getTime() + 1);
    return { filename: "recovered.jpeg", mediaType: "image" };
  });
  await expect(RetryFailedMediaService("photo-1", admin)).rejects.toMatchObject({ statusCode: 410 });
  expect(update).not.toHaveBeenCalled();
  expect(require("fs").unlink).toHaveBeenCalledWith(expect.stringMatching(/recovered\.jpeg$/), expect.any(Function));
  expect(destroy).toHaveBeenCalledTimes(1);
});

test("expiry sweep deletes stale recovery data without deleting messages", async () => {
  const deleteMessages = jest.spyOn(Message, "destroy");
  const destroy = jest.spyOn(FailedMediaRecovery, "destroy").mockResolvedValue(1);
  await cleanupExpiredFailedMediaRecovery();
  expect(destroy).toHaveBeenCalledWith({ where: { expiresAt: expect.any(Object) } });
  expect(deleteMessages).not.toHaveBeenCalled();
});
