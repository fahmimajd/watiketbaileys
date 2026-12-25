import { publishMessageEvent } from "../../libs/socket";
import Message from "../../models/Message";
import type { StoredWhatsAppKey } from "./MessageReactionView";

interface MessageData {
  id: string;
  ticketId: number;
  body: string;
  contactId?: number;
  fromMe?: boolean;
  read?: boolean;
  mediaType?: string;
  mediaUrl?: string;
  quotedMsgId?: string;
  whatsappKey?: StoredWhatsAppKey;
}
interface Request {
  messageData: MessageData;
}

const CreateMessageService = async ({
  messageData
}: Request): Promise<Message> => {
  // Transport identity is insert-only, even if WhatsApp replays an existing message ID.
  await Message.upsert(messageData, {
    fields: ["body", "contactId", "read", "mediaType", "mediaUrl", "quotedMsgId"]
  });

  const message = await Message.findByPk(messageData.id, {
    include: [
      "contact",
      {
        model: Message,
        as: "quotedMsg",
        include: ["contact"]
      }
    ]
  });

  if (!message) {
    throw new Error("ERR_CREATING_MESSAGE");
  }

  await publishMessageEvent(message, "create");

  return message;
};

export default CreateMessageService;
