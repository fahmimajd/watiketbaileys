import type { BaileysEventMap, WASocket, WAMessageKey } from "@whiskeysockets/baileys";
import type { Transaction } from "sequelize";
import AppError from "../../errors/AppError";
import GetTicketWbot from "../../helpers/GetTicketWbot";
import { getJidUser } from "../../helpers/Jid";
import { publishTicketEvent } from "../../libs/socket";
import Message from "../../models/Message";
import { reactionView, type ReactionUpdate } from "../MessageServices/MessageReactionView";
import withTicketWork from "../TicketServices/WithTicketWork";

type Reaction = BaileysEventMap["messages.reaction"][number]["reaction"];
type ActorReaction = NonNullable<Message["reactionState"]>["actors"][number];
const emojiSequence = new RegExp("^(?:\\p{RGI_Emoji}|\\p{Emoji}\\uFE0F?|[#*0-9]\\u20E3)(?![\\s\\S])", "v");
const validEmoji = (text: unknown): text is string => typeof text === "string" &&
  (text === "" || (text.length <= 64 && !/^[#*0-9]\uFE0F?$/.test(text) && emojiSequence.test(text)));

function normalizeJid(jid?: string | null): string | undefined {
  if (!jid?.includes("@")) return;
  const [user, domain] = [getJidUser(jid), jid.slice(jid.indexOf("@") + 1)];
  if (!user) return;
  if (domain === "g.us") return `${user}@g.us`;
  if (domain === "lid" || domain === "hosted.lid") return `${user}@lid`;
  if (domain === "s.whatsapp.net" || domain === "c.us" || domain === "hosted") return `${user}@s.whatsapp.net`;
}

async function aliases(sock: WASocket, jid?: string | null, alt?: string): Promise<Set<string>> {
  const primary = normalizeJid(jid);
  const alternate = normalizeJid(alt);
  const result = new Set<string>();
  if (primary) result.add(primary);
  if (alternate) result.add(alternate);
  if (!primary || alternate || primary.endsWith("@g.us")) return result;
  const lid = primary.endsWith("@lid");
  const user = getJidUser(primary);
  const key = lid ? `${user}_reverse` : user;
  const mapped = (await sock.authState.keys.get("lid-mapping", [key]))[key];
  if (typeof mapped === "string" && /^\d+$/.test(mapped)) result.add(`${mapped}@${lid ? "s.whatsapp.net" : "lid"}`);
  return result;
}

async function saveReaction(message: Message, actor: ActorReaction, identities: Set<string>, transaction: Transaction) {
  const state = message.reactionState;
  const actors = state?.actors ?? [];
  const matches = actors.filter(item => identities.has(item.jid));
  // Keep removals as tombstones so reconnects cannot replay an older reaction.
  if (matches.some(item => item.id === actor.id || item.at > actor.at || (item.at === actor.at && item.id >= actor.id))) return;
  const reactionState = { version: (state?.version ?? 0) + 1,
    actors: [...actors.filter(item => !identities.has(item.jid)), actor] };
  await message.update({ reactionState }, { transaction, silent: true });
  return reactionView({ id: message.id, ticketId: message.ticketId, reactionState });
}

const publish = (message: ReactionUpdate) => publishTicketEvent(message.ticketId, "appMessage", {
  action: "update", reactionsOnly: true, message
}, [String(message.ticketId)]);

export async function receiveWhatsAppReaction(sock: WASocket, whatsappId: number, key: WAMessageKey, reaction: Reaction) {
  const envelope = reaction.key as WAMessageKey | undefined;
  const at = Number(reaction.senderTimestampMs);
  const emoji = reaction.text ?? "";
  if (!key?.id || !envelope?.id || !Number.isSafeInteger(at) || at <= 0 || !validEmoji(emoji)) return;
  const view = await Message.sequelize!.transaction(async transaction => {
    const message = await Message.findByPk(key.id!, { transaction, lock: transaction.LOCK.UPDATE });
    const stored = message?.whatsappKey;
    if (!message || message.isDeleted || stored?.whatsappId !== whatsappId ||
      (key.fromMe != null && key.fromMe !== message.fromMe)) return;

    const expected = await aliases(sock, stored.remoteJid, stored.remoteJidAlt);
    const chat = await aliases(sock, envelope.remoteJid, envelope.remoteJidAlt);
    const targetChat = normalizeJid(key.remoteJid);
    if (!targetChat || (!chat.has(targetChat) && !expected.has(targetChat)) ||
      ![...chat].some(jid => expected.has(jid))) return;

    const identities = envelope.fromMe ? new Set(["self"]) : stored.remoteJid.endsWith("@g.us")
      ? await aliases(sock, envelope.participant, envelope.participantAlt) : new Set(["peer"]);
    const jid = [...identities].find(jid => jid.endsWith("@s.whatsapp.net")) ?? identities.values().next().value;
    if (jid && !jid.endsWith("@g.us")) return saveReaction(message, { jid, id: envelope.id!, at, emoji }, identities, transaction);
  });
  if (view) await publish(view);
}

export async function sendWhatsAppReaction(userId: string | number, messageId: string, emoji: unknown) {
  if (!validEmoji(emoji)) throw new AppError("ERR_INVALID_REACTION", 400);
  const record = await Message.findByPk(messageId, { attributes: ["ticketId"] });
  if (!record) throw new AppError("ERR_NO_MESSAGE_FOUND", 404);
  const result = await withTicketWork(userId, record.ticketId, async (ticket, transaction) => {
    if (ticket.status !== "open") throw new AppError("ERR_NO_PERMISSION", 403);
    const message = await Message.findOne({ where: { id: messageId, ticketId: ticket.id }, transaction, lock: transaction.LOCK.UPDATE });
    if (!message || message.isDeleted) throw new AppError("ERR_NO_MESSAGE_FOUND", 404);
    const stored = message.whatsappKey;
    if (!stored || stored.whatsappId !== ticket.whatsappId || !normalizeJid(stored.remoteJid) ||
      (stored.remoteJid.endsWith("@g.us") && !stored.participant)) throw new AppError("ERR_REACTION_UNAVAILABLE", 409);
    const previous = message.reactionState?.actors.find(actor => actor.jid === "self");
    if ((previous?.emoji ?? "") === emoji) return { view: reactionView(message), changed: false };
    const sock = GetTicketWbot(ticket);
    const { remoteJid, participant } = stored;
    const key = { id: message.id, fromMe: message.fromMe, remoteJid, ...(participant && { participant }) };
    const at = Math.max(Date.now(), (previous?.at ?? 0) + 1);
    let id: string | null | undefined;
    try {
      const sent = await sock.sendMessage(remoteJid, { react: { text: emoji, key, senderTimestampMs: at } });
      id = sent?.key.id;
    } catch {
      throw new AppError("ERR_SENDING_REACTION", 502);
    }
    if (!id) throw new AppError("ERR_SENDING_REACTION", 502);
    const view = await saveReaction(message, { jid: "self", id, at, emoji }, new Set(["self"]), transaction);
    return { view: view ?? reactionView(message), changed: !!view };
  });
  if (result.changed) await publish(result.view);
  return result.view;
}
