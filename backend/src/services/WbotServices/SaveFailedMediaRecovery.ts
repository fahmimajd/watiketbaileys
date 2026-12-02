import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import type { proto } from "@whiskeysockets/baileys";
import { Op } from "sequelize";
import FailedMediaRecovery from "../../models/FailedMediaRecovery";

const MEDIA_FIELDS = ["imageMessage", "videoMessage", "audioMessage", "documentMessage"] as const;
const RECOVERY_DAYS = 7;

export const cleanupExpiredFailedMediaRecovery = async (): Promise<void> => {
  await FailedMediaRecovery.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } });
};

const encryptionKey = (): Buffer => {
  const key = Buffer.from(process.env.MEDIA_RECOVERY_KEY || "", "base64");
  if (key.length !== 32) throw new Error("MEDIA_RECOVERY_KEY must be 32 random bytes in base64");
  return key;
};

export const decryptFailedMediaRecovery = (payload: string): proto.IWebMessageInfo => {
  const [iv, tag, ciphertext] = payload.split(".").map(part => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  const { key, field, media } = JSON.parse(Buffer.concat([
    decipher.update(ciphertext), decipher.final()
  ]).toString("utf8"));
  if (!MEDIA_FIELDS.includes(field) || !media?.mediaKey || !key?.id || !key?.remoteJid) {
    throw new Error("Invalid failed media recovery payload");
  }
  return { key, message: { [field]: { ...media, mediaKey: Buffer.from(media.mediaKey, "base64") } } };
};

const SaveFailedMediaRecovery = async (message: proto.IWebMessageInfo): Promise<void> => {
  const key = message.key;
  const field = MEDIA_FIELDS.find(name => message.message?.[name]);
  const media = field && message.message?.[field];
  if (!key?.id || !key.remoteJid || !media?.mediaKey || (!media.url && !media.directPath)) return;

  const secret = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const data = JSON.stringify({
    key: { id: key.id, remoteJid: key.remoteJid, fromMe: false, participant: key.participant },
    field,
    media: {
      mediaKey: Buffer.from(media.mediaKey).toString("base64"),
      url: media.url || "",
      directPath: media.directPath,
      mimetype: media.mimetype,
      fileName: "fileName" in media ? media.fileName : undefined
    }
  });
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  await FailedMediaRecovery.upsert({
    messageId: key.id,
    payload: [iv, cipher.getAuthTag(), encrypted].map(part => part.toString("base64")).join("."),
    expiresAt: new Date(Date.now() + RECOVERY_DAYS * 24 * 60 * 60 * 1000)
  });
};

export default SaveFailedMediaRecovery;
