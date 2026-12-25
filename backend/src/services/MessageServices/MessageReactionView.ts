import type Message from "../../models/Message";

export interface StoredWhatsAppKey {
  whatsappId: number;
  remoteJid: string;
  remoteJidAlt?: string;
  participant?: string | null;
  participantAlt?: string;
}

export interface ReactionState {
  version: number;
  actors: { jid: string; id: string; at: number; emoji: string }[];
}

export interface ReactionUpdate {
  id: string;
  ticketId: number;
  reactionVersion: number;
  reactions: { emoji: string; count: number; fromMe: boolean }[];
}

export function reactionView(message: Pick<Message, "id" | "ticketId" | "reactionState">): ReactionUpdate {
  const state = message.reactionState;
  const counts = new Map<string, ReactionUpdate["reactions"][number]>();
  for (const { jid, emoji } of state?.actors ?? []) {
    if (!emoji) continue;
    const previous = counts.get(emoji);
    if (previous) {
      previous.count++;
      previous.fromMe ||= jid === "self";
    } else counts.set(emoji, { emoji, count: 1, fromMe: jid === "self" });
  }
  return {
    id: message.id,
    ticketId: message.ticketId,
    reactionVersion: state?.version ?? 0,
    reactions: [...counts.values()].sort((a, b) => a.emoji < b.emoji ? -1 : 1)
  };
}

export function publicMessage(message: Message, whatsappId?: number | null) {
  const { whatsappKey: _key, reactionState: _state, quotedMsg, ...data } = message.toJSON<Message>();
  const { whatsappKey: _quotedKey, reactionState: _quotedState, ...quote } = quotedMsg ?? {} as Partial<Message>;
  return { ...data, quotedMsg: quotedMsg ? quote : quotedMsg, ...reactionView(message),
    canReact: !!_key && (!_key.remoteJid.endsWith("@g.us") || !!_key.participant) &&
      (whatsappId === undefined || _key.whatsappId === whatsappId) };
}
