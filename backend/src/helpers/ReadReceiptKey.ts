import type Message from "../models/Message";
import type Ticket from "../models/Ticket";
import { buildJidFromNumber } from "./Jid";

export default function readReceiptKey(ticket: Ticket, message: Message) {
  const group = ticket.isGroup || ticket.contact.isGroup;
  const sender = message.contact;
  if (group && (!sender?.number || sender.isGroup || message.contactId === ticket.contact.id)) return null;
  return {
    remoteJid: buildJidFromNumber(ticket.contact.number, group),
    id: message.id,
    fromMe: false,
    participant: group ? buildJidFromNumber(sender.number, false) : undefined
  };
}
