import { randomBytes } from "crypto";
import SaveFailedMediaRecovery, { decryptFailedMediaRecovery } from "../../../services/WbotServices/SaveFailedMediaRecovery";
import FailedMediaRecovery from "../../../models/FailedMediaRecovery";
import RetryFailedMediaService from "../../../services/WbotServices/RetryFailedMediaService";
import Message from "../../../models/Message";
import Ticket from "../../../models/Ticket";
import { getWbot } from "../../../libs/wbot-baileys";
import { saveMediaToDisk } from "../../../services/WbotServices/baileysMessageListener";

jest.mock("../../../libs/wbot-baileys", () => ({ getWbot: jest.fn() }));
jest.mock("../../../services/WbotServices/baileysMessageListener", () => ({ saveMediaToDisk: jest.fn() }));
jest.mock("fs", () => ({ ...jest.requireActual("fs"), unlink: jest.fn((_path, callback) => callback(null)) }));
jest.mock("../../../libs/socket", () => ({ getIO: () => ({ to: () => ({ emit: jest.fn() }) }) }));
import type { proto } from "@whiskeysockets/baileys";
import { cleanupExpiredFailedMediaRecovery } from "../../../services/WbotServices/SaveFailedMediaRecovery";

beforeEach(() => {
  jest.clearAllMocks();
  process.env.MEDIA_RECOVERY_KEY = randomBytes(32).toString("base64");
  jest.spyOn(FailedMediaRecovery, "upsert").mockResolvedValue(undefined as any);
});
afterEach(() => {
  delete process.env.MEDIA_RECOVERY_KEY;
  jest.restoreAllMocks();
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

test("retry updates only the failed message when its authenticated admin has recovery data", async () => {
  const original: proto.IWebMessageInfo = { key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } };
  await SaveFailedMediaRecovery(original);
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  const destroy = jest.fn().mockResolvedValue(undefined);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000), destroy } as any);
  const repaired = { id: "photo-1", mediaUrl: "https://example.test/recovered.jpeg", body: "recovered.jpeg" };
  jest.spyOn(Message, "findByPk").mockResolvedValueOnce({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any).mockResolvedValueOnce(repaired as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  jest.spyOn(Message, "update").mockResolvedValue([1] as any);
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ filename: "recovered.jpeg", mediaType: "image" });

  expect(await RetryFailedMediaService("photo-1", "admin")).toBe(repaired);
  expect(Message.update).toHaveBeenCalledWith(expect.objectContaining({ mediaUrl: "recovered.jpeg" }), expect.objectContaining({ where: expect.objectContaining({ id: "photo-1", ticketId: 88 }) }));
  expect((saveMediaToDisk as jest.Mock).mock.calls[0][1].key.id).toBe("photo-1");
  expect(destroy).toHaveBeenCalledTimes(1);
  expect(Message.findByPk).toHaveBeenCalledWith("photo-1", { include: ["contact", "quotedMsg"] });
});

test("non-admin cannot trigger download", async () => {
  await expect(RetryFailedMediaService("photo-1", "user")).rejects.toMatchObject({ statusCode: 403 });
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("missing metadata never starts another download", async () => {
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue(null as any);
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 404 });
  expect(saveMediaToDisk).not.toHaveBeenCalled();
});

test("metadata for another message is refused without changing a ticket", async () => {
  await SaveFailedMediaRecovery({ key: { id: "other", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  const update = jest.spyOn(Message, "update");
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 404 });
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
  expect(await RetryFailedMediaService("photo-1", "admin")).toBe(repaired);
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
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 502 });
  expect(update).not.toHaveBeenCalled();
});

test("a competing update prevents replacement and removes the newly downloaded file", async () => {
  await SaveFailedMediaRecovery({ key: { id: "photo-1", remoteJid: "123@s.whatsapp.net" }, message: { imageMessage: { mediaKey: Buffer.from("secret"), url: "https://example.test/photo" } } });
  const payload = (FailedMediaRecovery.upsert as jest.Mock).mock.calls[0][0].payload;
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ payload, expiresAt: new Date(Date.now() + 60000) } as any);
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(Ticket, "findByPk").mockResolvedValue({ id: 88, whatsappId: 3 } as any);
  jest.spyOn(Message, "update").mockResolvedValue([0] as any);
  (getWbot as jest.Mock).mockReturnValue({});
  (saveMediaToDisk as jest.Mock).mockResolvedValue({ filename: "recovered.jpeg", mediaType: "image" });
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 409 });
  expect(require("fs").unlink).toHaveBeenCalledWith(expect.stringMatching(/recovered\.jpeg$/), expect.any(Function));
});

test("parallel retries for one message do not start a second download", async () => {
  let finish!: (value: any) => void;
  jest.spyOn(Message, "findByPk").mockResolvedValue({ id: "photo-1", ticketId: 88, fromMe: false, mediaUrl: null, mediaType: "image", body: "[Media gagal diunduh. Minta pengirim mengirim ulang.]" } as any);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockReturnValue(new Promise(resolve => { finish = resolve; }) as any);
  const first = RetryFailedMediaService("photo-1", "admin");
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 409 });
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
    const retry = RetryFailedMediaService("photo-1", "admin");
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
  const destroy = jest.fn().mockResolvedValue(undefined);
  jest.spyOn(FailedMediaRecovery, "findByPk").mockResolvedValue({ expiresAt: new Date(Date.now() - 1000), destroy } as any);
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 410 });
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
  await expect(RetryFailedMediaService("photo-1", "admin")).rejects.toMatchObject({ statusCode: 410 });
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
