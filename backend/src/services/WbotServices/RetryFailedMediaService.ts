import { unlink } from "fs";
import { join } from "path";
import { promisify } from "util";
import AppError from "../../errors/AppError";
import { publishMessageEvent } from "../../libs/socket";
import { getWbot } from "../../libs/wbot-baileys";
import Message from "../../models/Message";
import Ticket from "../../models/Ticket";
import FailedMediaRecovery from "../../models/FailedMediaRecovery";
import { canReadTicket, findTicketActor, lockTicketAccounts, TicketActor } from "../TicketServices/TicketAccess";
import { saveMediaToDisk } from "./baileysMessageListener";
import { decryptFailedMediaRecovery } from "./SaveFailedMediaRecovery";
import { logger } from "../../utils/logger";

const unlinkAsync = promisify(unlink);
const inFlight = new Set<string>();
const FAILED_MEDIA_SUFFIX = "[Media gagal diunduh. Minta pengirim mengirim ulang.]";

const RetryFailedMediaService = async (messageId: string, actor: TicketActor): Promise<Message> => {
  const message = await Message.findByPk(messageId);
  if (!message) throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
  const ticket = await Ticket.findByPk(message.ticketId);
  if (!ticket || !canReadTicket(actor, ticket)) throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
  if (inFlight.has(messageId)) throw new AppError("MEDIA_RETRY_IN_PROGRESS", 409);
  if (message.fromMe || message.mediaUrl || !message.body?.endsWith(FAILED_MEDIA_SUFFIX)) {
    throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
  }
  inFlight.add(messageId);
  try {
    const record = await FailedMediaRecovery.findByPk(messageId);
    if (!record) throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
    if (record.expiresAt.getTime() <= Date.now()) {
      await record.destroy();
      throw new AppError("MEDIA_RETRY_EXPIRED", 410);
    }
    const original = decryptFailedMediaRecovery(record.payload);
    if (original.key?.id !== message.id || original.key?.fromMe ||
        !["image", "video", "audio", "document"].includes(message.mediaType) ||
        !Object.prototype.hasOwnProperty.call(original.message || {}, `${message.mediaType}Message`)) {
      throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
    }

    const abort: { aborted: boolean; onAbort?: () => void } = { aborted: false };
    let timer: NodeJS.Timeout;
    const download = saveMediaToDisk(getWbot(ticket.whatsappId), original, abort);
    const media = await Promise.race([
      download,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          abort.aborted = true;
          abort.onAbort?.();
          reject(new AppError("MEDIA_RETRY_TIMEOUT", 504));
        }, 30000);
      })
    ]).finally(() => clearTimeout(timer));
    if (!media || media.failed || !media.filename) throw new AppError("MEDIA_RETRY_FAILED", 502);
    if (record.expiresAt.getTime() <= Date.now()) {
      await unlinkAsync(join(__dirname, "..", "..", "..", "public", media.filename));
      await record.destroy();
      throw new AppError("MEDIA_RETRY_EXPIRED", 410);
    }

    const body = message.body.slice(0, -FAILED_MEDIA_SUFFIX.length).replace(/\n$/, "") || media.displayName || media.filename;
    try {
      await Ticket.sequelize!.transaction(async transaction => {
        await lockTicketAccounts([actor.id], transaction);
        const locked = await Ticket.findByPk(ticket.id, { transaction, lock: transaction.LOCK.UPDATE });
        const currentActor = await findTicketActor(actor.id, transaction);
        if (!currentActor || !locked || !canReadTicket(currentActor, locked)) {
          throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
        }
        const [updated] = await Message.update({ mediaUrl: media.filename, body }, {
          transaction,
          where: { id: message.id, ticketId: ticket.id, fromMe: false, mediaUrl: null, body: message.body }
        });
        if (!updated) throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 409);
      });
    } catch (err) {
      await unlinkAsync(join(__dirname, "..", "..", "..", "public", media.filename));
      throw err;
    }
    await record.destroy().catch(err => logger.error({ err, messageId }, "Failed to remove repaired media recovery data"));
    const repaired = await Message.findByPk(messageId, {
      include: ["contact", { model: Message, as: "quotedMsg", where: { ticketId: ticket.id }, required: false }]
    }).catch(err => {
      logger.error({ err, messageId }, "Failed to reload repaired media message");
      return null;
    });
    if (!repaired) {
      message.setDataValue("mediaUrl", media.filename);
      message.setDataValue("body", body);
    }
    try {
      await publishMessageEvent(repaired || message, "update");
    } catch (err) {
      logger.error({ err, messageId }, "Failed to notify repaired media message");
    }
    const currentActor = await findTicketActor(actor.id);
    const currentTicket = await Ticket.findByPk(ticket.id, { attributes: ["status", "userId", "queueId"] });
    if (!currentActor || !currentTicket || !canReadTicket(currentActor, currentTicket)) {
      throw new AppError("MEDIA_RETRY_NOT_AVAILABLE", 404);
    }
    return repaired || message;
  } finally {
    inFlight.delete(messageId);
  }
};

export default RetryFailedMediaService;
