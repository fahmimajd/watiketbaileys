import { getIO } from "../../libs/socket";
import Contact from "../../models/Contact";

interface ExtraInfo {
  name: string;
  value: string;
}

interface Request {
  name: string;
  number: string;
  isGroup: boolean;
  email?: string;
  profilePicUrl?: string;
  extraInfo?: ExtraInfo[];
}

const CreateOrUpdateContactService = async ({
  name,
  number: rawNumber,
  profilePicUrl,
  isGroup,
  email = "",
  extraInfo = []
}: Request): Promise<Contact> => {
  const number = isGroup ? rawNumber : rawNumber.replace(/[^0-9]/g, "");

  const io = getIO();
  let contact: Contact | null;

  contact = await Contact.findOne({ where: { number } });

  if (!contact) {
    const [found, created] = await Contact.findOrCreate({
      where: { number },
      defaults: {
        name,
        number,
        profilePicUrl,
        email,
        isGroup,
        extraInfo
      }
    });
    contact = found;
    if (created) {
      io.emit("contact", {
        action: "create",
        contact
      });
      return contact;
    }
  }

  const updates: Record<string, unknown> = {};
  if (typeof profilePicUrl !== "undefined" && profilePicUrl !== contact.profilePicUrl) {
    updates.profilePicUrl = profilePicUrl;
  }
  if (name && name !== contact.name && (isGroup || (contact.name === number && name !== number))) {
    updates.name = name;
  }
  if (contact.isGroup !== isGroup) {
    updates.isGroup = isGroup;
  }

  if (Object.keys(updates).length > 0) {
    await contact.update(updates);
    await contact.reload();

    io.emit("contact", {
      action: "update",
      contact
    });
  }
  return contact;
};

export default CreateOrUpdateContactService;
