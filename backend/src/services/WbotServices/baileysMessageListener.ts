import { extname, join } from "path";
import { promisify } from "util";
import { writeFile, unlink } from "fs";
import * as Sentry from "@sentry/node";
import type { BaileysEventMap, WASocket, WAMessage, proto } from "@whiskeysockets/baileys";
import { Op } from "sequelize";

import Queue from "../../models/Queue";
import Ticket from "../../models/Ticket";
import Message from "../../models/Message";
import Whatsapp from "../../models/Whatsapp";

import CreateOrUpdateContactService from "../ContactServices/CreateOrUpdateContactService";
import FindOrCreateTicketService from "../TicketServices/FindOrCreateTicketService";
import CreateMessageService from "../MessageServices/CreateMessageService";
import { logger } from "../../utils/logger";
import ShowWhatsAppService from "../WhatsappService/ShowWhatsAppService";
import Setting from "../../models/Setting";
import ShowTicketService from "../TicketServices/ShowTicketService";
import formatBody from "../../helpers/Mustache";
import { publishMessageEvent, publishTicketUpdate } from "../../libs/socket";
import { getBaileysModule } from "../../libs/baileysLoader";
import SaveFailedMediaRecovery from "./SaveFailedMediaRecovery";
import { receiveWhatsAppReaction } from "./WhatsAppReactions";
import { getJidUser } from "../../helpers/Jid";

const writeFileAsync = promisify(writeFile);
const unlinkAsync = promisify(unlink);
const FAILED_MEDIA_SUFFIX = "[Media gagal diunduh. Minta pengirim mengirim ulang.]";

const GROUP_METADATA_TTL_MS = 5 * 60 * 1000;
const groupMetadataCache = new Map<string, { subject?: string; expiresAt: number }>();

const getGroupSubject = async (sock: WASocket, jid: string): Promise<string | undefined> => {
  const now = Date.now();
  const cached = groupMetadataCache.get(jid);
  if (cached && cached.expiresAt > now) {
    return cached.subject;
  }

  try {
    const metadata = await sock.groupMetadata(jid);
    const subject = metadata?.subject || undefined;
    groupMetadataCache.set(jid, { subject, expiresAt: now + GROUP_METADATA_TTL_MS });
    return subject;
  } catch (err) {
    groupMetadataCache.delete(jid);
    throw err;
  }
};

const getMsgText = (m: proto.IWebMessageInfo): string | undefined => {
  const msg = m.message as proto.IMessage | undefined;
  if (!msg) return undefined;
  if (msg.conversation) return msg.conversation as string;
  if (msg.extendedTextMessage?.text) return msg.extendedTextMessage.text as string;
  if (msg.imageMessage?.caption) return msg.imageMessage.caption as string;
  if (msg.videoMessage?.caption) return msg.videoMessage.caption as string;
  if (msg.documentMessage?.caption) return msg.documentMessage.caption as string;
  if ((msg.ephemeralMessage?.message as any)?.conversation) return (msg.ephemeralMessage!.message as any).conversation as string;
  if ((msg.viewOnceMessage?.message as any)?.conversation) return (msg.viewOnceMessage!.message as any).conversation as string;
  return undefined;
};

const isFromGroup = (jid: string): boolean => jid.endsWith("@g.us");

const jidToNumber = (jid: string): string => getJidUser(jid);

const getJidDomain = (jid?: string): string => {
  if (!jid) return "";
  const atIndex = jid.indexOf("@");
  return atIndex > -1 ? jid.slice(atIndex + 1) : "";
};

const isPhoneNumberJid = (jid?: string): boolean => {
  if (!jid) return false;
  const domain = getJidDomain(jid);
  return domain === "s.whatsapp.net" || domain === "c.us" || domain === "hosted";
};

const isDirectMessageJid = (jid?: string): boolean => {
  const domain = getJidDomain(jid);
  return isPhoneNumberJid(jid) || domain === "lid" || domain === "hosted.lid";
};

const directMessageAcks: Partial<Record<proto.WebMessageInfo.Status, number>> = {
  2: 1, // SERVER_ACK
  3: 2, // DELIVERY_ACK
  4: 3, // READ
  5: 4 // PLAYED
};

const preferPhoneNumberJid = (jid?: string, alt?: string): string | undefined => {
  if (isPhoneNumberJid(jid)) {
    return jid;
  }
  if (isPhoneNumberJid(alt)) {
    return alt;
  }
  return jid || alt;
};

const GENERIC_PUSHNAME_PREFIXES = [
  "server",
  "layanan",
  "aduan",
  "customer service",
  "support",
  "whatsapp",
  "notifikasi",
  "pesan",
  "pengaduan"
];

const sanitizePushName = (value?: string): string | undefined => {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalized = trimmed.toLowerCase();
  if (/^(\+?\d[\d\s-]{4,})$/.test(trimmed)) {
    return undefined;
  }
  if (GENERIC_PUSHNAME_PREFIXES.some(prefix => normalized.startsWith(prefix))) {
    return undefined;
  }
  return trimmed;
};

const intakeStopped = new Error("WhatsApp intake stopped");

type TransportWork = <T>(work: () => Promise<T>) => Promise<T>;

export const saveMediaToDisk = async (
  sock: WASocket,
  m: proto.IWebMessageInfo,
  signal?: { aborted: boolean; onAbort?: () => void },
  withTransport?: TransportWork
): Promise<{ filename: string; mimetype: string; mediaType: string; displayName?: string; failed?: boolean } | null> => {
  const { downloadMediaMessage, assertMediaContent, encryptMediaRetryRequest, decryptMediaRetryData, getUrlFromDirectPath, proto: baileysProto } = await getBaileysModule();
  const msg = m.message as proto.IMessage | undefined;
  if (!msg) return null;

  let mediaType: string | null = null;
  let mimetype: string | undefined;
  let displayName: string | undefined;
  if (msg.imageMessage) {
    mediaType = "image";
    mimetype = msg.imageMessage.mimetype as string | undefined;
  } else if (msg.videoMessage) {
    mediaType = "video";
    mimetype = msg.videoMessage.mimetype as string | undefined;
  } else if (msg.audioMessage) {
    mediaType = "audio";
    mimetype = msg.audioMessage.mimetype as string | undefined;
  } else if (msg.documentMessage) {
    mediaType = "document";
    mimetype = msg.documentMessage.mimetype as string | undefined;
    displayName = msg.documentMessage.fileName as string | undefined;
  }

  if (!mediaType) return null;

  const reuploadRequest = signal ? (message: WAMessage) => new Promise<WAMessage>((resolve, reject) => {
    if (signal.aborted) return reject(new Error("Media retry timed out"));
    const content = assertMediaContent(message.message);
    const key = message.key;
    const msgId = key.id;
    const mediaKey = content.mediaKey;
    const meId = sock.authState.creds.me?.id;
    if (!msgId || !key.remoteJid || !mediaKey || !meId) return reject(new Error("Missing media retry metadata"));
    const onUpdate = (updates: any[]) => {
      const result = updates.find(update => update.key.id === key.id && update.key.remoteJid === key.remoteJid);
      if (!result) return;
      if (result.error) return finish(result.error);
      try {
        const media = decryptMediaRetryData(result.media, mediaKey, msgId);
        if (media.result !== baileysProto.MediaRetryNotification.ResultType.SUCCESS || !media.directPath) throw new Error("Media reupload failed");
        content.directPath = media.directPath;
        content.url = getUrlFromDirectPath(media.directPath);
        finish(undefined);
      } catch (err) {
        finish(err);
      }
    };
    const finish = (error?: unknown) => {
      sock.ev.off("messages.media-update", onUpdate);
      if (signal.onAbort === onAbort) signal.onAbort = undefined;
      if (error) reject(error);
      else resolve(message);
    };
    const onAbort = () => finish(new Error("Media retry timed out"));
    signal.onAbort = onAbort;
    sock.ev.on("messages.media-update", onUpdate);
    sock.sendNode(encryptMediaRetryRequest(key, mediaKey, meId)).catch(finish);
  }) : (message: WAMessage) => withTransport
    ? withTransport(() => sock.updateMediaMessage(message))
    : sock.updateMediaMessage(message);

  try {
    let buffer: Buffer | undefined;
    if (signal?.aborted) throw new Error("Media retry timed out");
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const download = () => downloadMediaMessage(
          m as WAMessage,
          "buffer",
          {},
          { logger, reuploadRequest }
        );
        buffer = (withTransport ? await withTransport(download) : await download()) as Buffer;
        break;
      } catch (err) {
        if (signal?.aborted || err === intakeStopped || attempt === 2) throw err;
        await new Promise<void>(resolve => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
    if (!buffer) throw new Error("Empty media download");
    if (signal?.aborted) throw new Error("Media retry timed out");
    const ext = mediaType === "document" && displayName ? extname(displayName).slice(1) || "bin" : (mimetype || "application/octet-stream").split("/")[1] || "bin";
    const random = Math.random().toString(36).slice(2, 7);
    const filename = `${random}-${Date.now()}.${ext}`;
    const fullPath = join(__dirname, "..", "..", "..", "public", filename);
    await writeFileAsync(fullPath, buffer);
    if (signal?.aborted) {
      await unlinkAsync(fullPath);
      throw new Error("Media retry timed out");
    }
    return { filename, mimetype: mimetype || "", mediaType, displayName };
  } catch (err) {
    Sentry.captureException(err);
    logger.error({ err, messageId: m.key?.id, mediaType }, "Baileys media download failed");
    return { filename: "", mimetype: mimetype || "", mediaType, displayName, failed: true };
  }
};


export const wireBaileysMessageListeners = (
  sock: WASocket,
  whatsapp: Whatsapp,
  track?: (work: Promise<void>) => void
): (() => void) => {
  let accepting = true;
  const delayed = new Set<NodeJS.Timeout>();
  const transportWaits = new Set<() => void>();
  const admit = <T>(handle: (event: T) => Promise<void>) => (event: T): Promise<void> | undefined => {
    if (!accepting) return;
    const work = Promise.resolve().then(() => handle(event)).catch(err => logger.error(err));
    track?.(work);
    return work;
  };
  const on = <T extends keyof BaileysEventMap>(event: T, handle: (update: BaileysEventMap[T]) => Promise<void>) =>
    sock.ev.on(event, admit(handle));
  const withTransport: TransportWork = async work => {
    let interrupt: (() => void) | undefined;
    try {
      return await new Promise((resolve, reject) => {
        interrupt = () => reject(intakeStopped);
        if (!accepting) return interrupt();
        transportWaits.add(interrupt);
        work().then(resolve, reject);
      });
    } finally {
      if (interrupt) transportWaits.delete(interrupt);
    }
  };

  let pendingAck = Promise.resolve();
  const serializeAck = <T>(handle: (updates: T) => Promise<void>) => (updates: T) => {
    const work = pendingAck.then(() => handle(updates));
    pendingAck = work.catch(() => undefined);
    return work;
  };
  // shortcut: retain the latest 1024 unmatched receipts per session; use durable staging if imports outlast this buffer.
  const earlyAcks = new Map<string, number>();
  const saveDirectMessage = serializeAck(async ({ messageData, status }: {
    messageData: Parameters<typeof CreateMessageService>[0]["messageData"] & { ack?: number };
    status?: proto.WebMessageInfo.Status | null;
  }) => {
    const { id } = messageData;
    const ack = Math.max(earlyAcks.get(id) ?? 0, status == null ? 0 : directMessageAcks[status] ?? 0);
    if (ack > 0) {
      const existing = await Message.findByPk(id, { attributes: ["ack"] });
      if (ack > (existing?.ack ?? 0)) messageData.ack = ack;
    }
    await CreateMessageService({ messageData });
    earlyAcks.delete(id);
  });

  const pendingMessages = new Map<string, Promise<void>>();
  const applyReaction = async (key: BaileysEventMap["messages.reaction"][number]["key"], reaction: BaileysEventMap["messages.reaction"][number]["reaction"]) => {
    try {
      await receiveWhatsAppReaction(sock, whatsapp.id, key, reaction);
    } catch (err) {
      Sentry.captureException(err);
      logger.error("Baileys reaction update failed");
    }
  };
  on("messages.reaction", async reactions => {
    for (const { key, reaction } of reactions) {
      if (!key?.id) continue;
      await pendingMessages.get(key.id);
      await applyReaction(key, reaction);
    }
  });

  const upsert = admit(async ({ messages }: BaileysEventMap["messages.upsert"]) => {
    for (const m of messages) {
      try {
        const remoteJid = m.key.remoteJid as string;
        if (!remoteJid) continue;
        if (remoteJid === "status@broadcast") continue;
        const { id } = m.key;
        if (!id) continue;
        const { normalizeMessageContent } = await getBaileysModule();
        const normalizedContent = normalizeMessageContent(m.message);
        if (normalizedContent?.reactionMessage || normalizedContent?.encReactionMessage) continue;
        const fromMe = !!m.key.fromMe;
        const participant = m.key.participant || undefined;
        const isGroup = isFromGroup(remoteJid);
        const { remoteJidAlt, participantAlt } = m.key;
        let chatContactJid = preferPhoneNumberJid(remoteJid, remoteJidAlt) || remoteJid;
        if (!isGroup && getJidDomain(chatContactJid) === "lid") {
          const lid = getJidUser(chatContactJid);
          const key = `${lid}_reverse`;
          const mapped = (await sock.authState.keys.get("lid-mapping", [key]))[key];
          if (mapped && /^\d+$/.test(mapped)) chatContactJid = `${mapped}@s.whatsapp.net`;
          // shortcut: unmapped LIDs keep their own contact until Baileys supplies the phone mapping.
        }
        const remoteNumber = jidToNumber(chatContactJid);
        const rawPushName = typeof m.pushName === "string" ? m.pushName : undefined;
        const sanitizedPushName = fromMe ? undefined : sanitizePushName(rawPushName);
        const pushNameExtraInfo =
          !fromMe && rawPushName && rawPushName.trim()
            ? [{ name: "waPushName", value: rawPushName.trim() }]
            : [];

        const selfJid =
          (sock.user?.id as string | undefined) ||
          ((sock as any).authState?.creds?.me?.id as string | undefined);
        const selfLidJid = ((sock as any).authState?.creds?.me?.lid as string | undefined) || undefined;
        const normalizedSelfJid = preferPhoneNumberJid(selfJid, selfLidJid) || selfJid || selfLidJid;
        const selfNumber = normalizedSelfJid ? jidToNumber(normalizedSelfJid) : undefined;
        if (!fromMe && !isGroup && selfNumber && remoteNumber === selfNumber) {
          logger.info(`Skipping mirrored self-message for ${remoteJid}`);
          continue;
        }

        // Derive chat display name (prefer group subject or push name)
        let chatDisplayName = sanitizedPushName || remoteNumber;
        if (isGroup) {
          try {
            const subject = await withTransport(() => getGroupSubject(sock, remoteJid));
            if (subject) {
              chatDisplayName = subject;
            }
          } catch (err) {
            logger.warn({ err }, `Failed to load group metadata for ${remoteJid}`);
          }
        }

        let chatContact = await CreateOrUpdateContactService({
          name: chatDisplayName,
          number: remoteNumber,
          profilePicUrl: undefined,
          isGroup,
          extraInfo: pushNameExtraInfo
        } as any);

        if (!chatContact.profilePicUrl) {
          try {
            const fetchedChatProfilePicUrl = await withTransport(() => sock.profilePictureUrl(remoteJid, "image"));
            if (fetchedChatProfilePicUrl) {
              chatContact = await CreateOrUpdateContactService({
                name: chatDisplayName,
                number: remoteNumber,
                profilePicUrl: fetchedChatProfilePicUrl,
                isGroup,
                extraInfo: pushNameExtraInfo
              } as any);
            }
          } catch (err) {
            logger.warn({ err }, `Failed to load profile picture for ${remoteJid}`);
            // Use default avatar when profile picture cannot be fetched
            const defaultAvatarUrl = `${process.env.BACKEND_URL?.replace(/\/$/, "")}/public/default-avatar.png`;
            chatContact = await CreateOrUpdateContactService({
              name: chatDisplayName,
              number: remoteNumber,
              profilePicUrl: defaultAvatarUrl,
              isGroup,
              extraInfo: pushNameExtraInfo
            } as any);
          }
        }

        let participantContact = chatContact;
        if (isGroup && participant) {
          const participantAlt = (m.key as any).participantAlt as string | undefined;
          const participantContactJid = preferPhoneNumberJid(participant, participantAlt) || participant;
          const participantNumber = jidToNumber(participantContactJid);
          const participantName = sanitizedPushName || participantNumber;
          const participantExtraInfo =
            rawPushName && rawPushName.trim()
              ? [{ name: "waPushName", value: rawPushName.trim() }]
              : [];

          participantContact = await CreateOrUpdateContactService({
            name: participantName,
            number: participantNumber,
            profilePicUrl: undefined,
            isGroup: false,
            extraInfo: participantExtraInfo
          } as any);

          if (!participantContact.profilePicUrl) {
            try {
              const fetchedParticipantProfilePicUrl = await withTransport(() => sock.profilePictureUrl(participant, "image"));
              if (fetchedParticipantProfilePicUrl) {
                participantContact = await CreateOrUpdateContactService({
                  name: participantName,
                  number: participantNumber,
                  profilePicUrl: fetchedParticipantProfilePicUrl,
                  isGroup: false,
                  extraInfo: participantExtraInfo
                } as any);
              }
            } catch (err) {
              logger.warn({ err }, `Failed to load participant profile picture for ${participant}`);
              // Use default avatar when profile picture cannot be fetched
              const defaultAvatarUrl = `${process.env.BACKEND_URL?.replace(/\/$/, "")}/public/default-avatar.png`;
              participantContact = await CreateOrUpdateContactService({
                name: participantName,
                number: participantNumber,
                profilePicUrl: defaultAvatarUrl,
                isGroup: false,
                extraInfo: participantExtraInfo
              } as any);
            }
          }
        }

        const incoming = normalizedContent && normalizedContent !== m.message
          ? { ...m, message: normalizedContent }
          : m;
        const text = getMsgText(incoming) || "";
        const hasText = text.trim().length > 0;
        const mediaInfo = await saveMediaToDisk(sock, incoming, undefined, withTransport);
        if (!mediaInfo && !hasText) {
          continue;
        }
        let body = hasText ? text : "";
        if (mediaInfo?.failed) {
          body = `${body ? `${body}\n` : ""}${FAILED_MEDIA_SUFFIX}`;
        } else if (!hasText && mediaInfo) {
          body = mediaInfo.displayName || mediaInfo.filename;
        }

        let ticket: Ticket | null = null;
        if (fromMe) {
          ticket = await Ticket.findOne({
            where: {
              status: { [Op.or]: ["open", "pending"] },
              contactId: chatContact.id,
              whatsappId: whatsapp.id
            },
            order: [["updatedAt", "DESC"]]
          });
          if (!ticket) {
            continue; // do not create a ticket from our own message
          }
        } else {
          const unread = 1;
          ticket = await FindOrCreateTicketService(
            participantContact,
            whatsapp.id,
            unread,
            isGroup ? chatContact : undefined
          );
        }

        if (!ticket) {
          continue;
        }

        if (isGroup) {
          const updates: Record<string, unknown> = {};
          if (!ticket.isGroup) {
            updates.isGroup = true;
          }
          if (ticket.contactId !== chatContact.id) {
            updates.contactId = chatContact.id;
          }
          if (Object.keys(updates).length > 0) {
            await ticket.update(updates);
            await ticket.reload();
          }
        }

        const ticketId = ticket.id;

        const stanzaId = (incoming.message?.extendedTextMessage?.contextInfo?.stanzaId ||
          incoming.message?.imageMessage?.contextInfo?.stanzaId ||
          incoming.message?.videoMessage?.contextInfo?.stanzaId ||
          incoming.message?.documentMessage?.contextInfo?.stanzaId) as string | undefined;

        let quotedMsgId: string | undefined;
        if (stanzaId) {
          const found = await Message.findOne({ where: { id: stanzaId } });
          if (found) quotedMsgId = stanzaId;
        }

        const messageData = {
          id,
          ticketId: ticket.id,
          contactId: fromMe ? undefined : participantContact.id,
          body,
          fromMe,
          read: fromMe,
          mediaUrl: mediaInfo && !mediaInfo.failed ? mediaInfo.filename : undefined,
          mediaType: mediaInfo ? mediaInfo.mediaType : (hasText ? "chat" : undefined),
          quotedMsgId,
          whatsappKey: { whatsappId: whatsapp.id, remoteJid, remoteJidAlt, participant, participantAlt }
        };

        await ticket.update({ lastMessage: messageData.body });
        if (fromMe && m.key.id && isDirectMessageJid(remoteJid)) {
          await saveDirectMessage({ messageData, status: m.status });
        } else {
          await CreateMessageService({ messageData });
        }
        for (const reaction of m.reactions ?? []) await applyReaction(m.key, reaction);
        if (mediaInfo?.failed && !fromMe) {
          await SaveFailedMediaRecovery(incoming);
        }
        const normalizedText = text.trim().toLowerCase();
        if (accepting && !fromMe && normalizedText === "#cek_antrian") {
          try {
            const pendingCount = await Ticket.count({
              where: {
                status: "pending",
                whatsappId: whatsapp.id
              }
            });
            const queueReply = `Saat ini terdapat ${pendingCount} antrian yang belum diproses.`;
            await withTransport(() => sock.sendMessage(remoteJid, { text: queueReply }));
          } catch (countErr) {
            logger.error(`Baileys queue check error: ${countErr}`);
          }
        }

        if (!accepting) continue;
        // Auto-greeting/OOH only on first inbound message of a ticket (new), delayed by 10s
        try {
          const totalMsgs = await Message.count({ where: { ticketId } });
          const isFirstInbound = !fromMe && !isGroup && totalMsgs === 1;
          if (!isFirstInbound) {
            logger.info(`OOH: skip precheck (fromMe=${fromMe} isGroup=${isGroup} totalMsgs=${totalMsgs}) for ticket ${ticketId}`);
          }
          if (accepting && isFirstInbound) {
            const delay = Number(process.env.GREETING_DELAY_MS) || 10000;
            const intake = admit(async () => {
              try {
                const detailedWhats = await ShowWhatsAppService(whatsapp.id);
                // Out-of-hours auto reply check
                const keys = [
                  "outOfHours",
                  "outOfHoursMessage",
                  "businessHoursStart",
                  "businessHoursEnd",
                  "businessDays",
                  "businessTzOffsetMin"
                ];
                const all = await Setting.findAll({ where: { key: { [Op.in]: keys } } });
                const get = (k: string) => (all.find(s => s.key === k)?.value || "");
                const enabled = get("outOfHours") === "enabled";
                const message = get("outOfHoursMessage");
                const start = get("businessHoursStart") || "08:00";
                const end = get("businessHoursEnd") || "17:00";
                const days = (get("businessDays") || "1,2,3,4,5").split(",").map(x => parseInt(x.trim(), 10));
                const tzOffsetMin = parseInt(get("businessTzOffsetMin") || "0", 10);
                const normalizedTzOffset = isNaN(tzOffsetMin) ? 0 : tzOffsetMin;
                const serverOffsetMin = new Date().getTimezoneOffset();
                const totalOffsetMin = normalizedTzOffset + serverOffsetMin;
                const now = new Date(Date.now() + totalOffsetMin * 60000);
                const day = now.getDay();
                const [sh, sm] = start.split(":").map(Number);
                const [eh, em] = end.split(":").map(Number);
                const mins = now.getHours() * 60 + now.getMinutes();
                const sMin = sh * 60 + sm;
                const eMin = eh * 60 + em;
                const inBusiness = days.includes(day) && mins >= sMin && mins <= eMin;

                logger.info(`OOH check: enabled=${enabled} tzOffsetMin=${tzOffsetMin} start=${start} end=${end} days=${days.join(',')} nowLocal=${now.toISOString()} inBusiness=${inBusiness}`);

                const queues = detailedWhats.queues || [];
                const singleQueue = queues.length === 1 ? queues[0] : undefined;
                const greeting = singleQueue ? singleQueue.greetingMessage :
                  queues.length ? `${detailedWhats.greetingMessage || ""}\n${queues.map((q, i) => `*${i + 1}* - ${q.name}\n`).join("")}` :
                    detailedWhats.greetingMessage;
                const reply = enabled && message && !inBusiness ? message :
                  greeting && formatBody(`\u200e${greeting}`, chatContact);
                if (!singleQueue && !reply) return;

                const routedTicket = await Ticket.sequelize!.transaction(async transaction => {
                  if (singleQueue && !await Queue.findByPk(singleQueue.id, { transaction, lock: transaction.LOCK.SHARE })) return;
                  const intake = await Ticket.findByPk(ticketId, { transaction, lock: transaction.LOCK.UPDATE });
                  if (!intake || intake.status !== "pending" || intake.userId !== null ||
                      intake.queueId !== null || intake.whatsappId !== whatsapp.id) return;
                  if (singleQueue) await intake.update({ queueId: singleQueue.id }, { transaction });
                  if (reply) {
                    await withTransport(() => sock.sendMessage(remoteJid, { text: reply })).catch(err => logger.error({ err, ticketId }, "Intake reply failed"));
                  }
                  if (singleQueue) return ShowTicketService(intake.id, undefined, transaction);
                });
                if (routedTicket) await publishTicketUpdate(routedTicket, { status: "pending", userId: null, queueId: null });
              } catch (e) {
                logger.error(`Baileys greeting error: ${e}`);
              }
            });
            const timer = setTimeout(() => {
              delayed.delete(timer);
              return intake(undefined);
            }, delay);
            delayed.add(timer);
          }
        } catch (e) {
          logger.error(`Baileys greeting schedule error: ${e}`);
        }
      } catch (err) {
        Sentry.captureException(err);
        logger.error(`Baileys message handler error: ${err}`);
      }
    }
  });
  sock.ev.on("messages.upsert", event => {
    const work = upsert(event);
    if (!work) return;
    const ids = event.messages.map(message => message.key.id).filter((id): id is string => !!id);
    for (const id of ids) pendingMessages.set(id, work);
    return work.then(() => {
      for (const id of ids) if (pendingMessages.get(id) === work) pendingMessages.delete(id);
    });
  });
  on("groups.update", async updates => {
    const now = Date.now();
    for (const update of updates) {
      const id = update?.id as string | undefined;
      if (!id) continue;
      if (typeof update.subject !== "undefined") {
        groupMetadataCache.set(id, { subject: update.subject, expiresAt: now + GROUP_METADATA_TTL_MS });
        try {
          await CreateOrUpdateContactService({
            name: update.subject,
            number: jidToNumber(id),
            profilePicUrl: undefined,
            isGroup: true
          } as any);
        } catch (err) {
          logger.warn({ err }, `Failed to sync group contact name for ${id}`);
        }
      }
    }
  });

  on("message-receipt.update", serializeAck(async (updates: { key: { id?: string | null }; update?: { type?: string }; type?: string }[]) => {
    for (const u of updates) {
      try {
        const id = u.key?.id;
        if (!id) continue;
        
        const messageToUpdate = await Message.findByPk(id, {
          include: ["contact", { model: Message, as: "quotedMsg", include: ["contact"] }]
        });
        
        if (!messageToUpdate) continue;
        if (!messageToUpdate.fromMe) continue;
        
        let ack = messageToUpdate.ack;
        const t: string | undefined = u.update?.type || u.type;
        
        if (t === "delivery") ack = Math.max(ack, 2);
        if (t === "read") ack = Math.max(ack, 3);
        if (t === "played") ack = Math.max(ack, 4);
        
        // Also update the read field for consistency
        const read = ack >= 3;
        
        await messageToUpdate.update({ ack, read });
        await publishMessageEvent(messageToUpdate, "update");
        
      } catch (err) {
        logger.error(`Baileys ack update error: ${err}`);
      }
    }
  }));

  on("messages.update", serializeAck<BaileysEventMap["messages.update"]>(async updates => {
    for (const { key, update } of updates) {
      try {
        if (!key.id || update.status == null) continue;
        const direct = isDirectMessageJid(key.remoteJid || undefined);
        if (direct && !key.fromMe) continue;
        const ack = direct ? directMessageAcks[update.status] : Math.min(update.status, 2);
        if (ack === undefined) continue;

        const message = await Message.findByPk(key.id, {
          include: [
            "contact",
            { model: Message, as: "quotedMsg", include: ["contact"] }
          ]
        });
        if (!message && direct) {
          if (ack > (earlyAcks.get(key.id) ?? 0)) {
            earlyAcks.delete(key.id);
            earlyAcks.set(key.id, ack);
            if (earlyAcks.size > 1024) earlyAcks.delete(earlyAcks.keys().next().value!);
          }
          continue;
        }
        if (!message?.fromMe || ack <= message.ack) continue;
        await message.update(direct && ack >= 3 ? { ack, read: true } : { ack });
        await publishMessageEvent(message, "update");
      } catch (err) {
        logger.error(`Baileys messages.update ack error: ${err}`);
      }
    }
  }));

  return () => {
    accepting = false;
    for (const timer of delayed) clearTimeout(timer);
    delayed.clear();
    // Optional transport work must not hold up an admitted database write or transaction.
    for (const interrupt of transportWaits) interrupt();
    transportWaits.clear();
  };
};

export default wireBaileysMessageListeners;
