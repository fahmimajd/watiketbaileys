import Contact from "../../../models/Contact";
import CreateOrUpdateContactService from "../../../services/ContactServices/CreateOrUpdateContactService";

jest.mock("../../../models/Contact", () => ({ __esModule: true, default: {
  findOne: jest.fn(), findOrCreate: jest.fn(), create: jest.fn()
} }));
jest.mock("../../../libs/socket", () => ({ getIO: () => ({ emit: jest.fn() }) }));

test("simultaneous first messages from the same phone share one contact", async () => {
  const saved = new Map<string, { id: number; number: string; name: string; isGroup: boolean; profilePicUrl?: string;
    update: jest.Mock; reload: jest.Mock }>();
  (Contact.findOne as jest.Mock).mockImplementation(async ({ where }: { where: { number: string } }) => {
    const found = saved.get(where.number);
    await new Promise<void>(resolve => setImmediate(resolve));
    return found || null;
  });
  (Contact.create as jest.Mock).mockImplementation(async (data: { number: string; name: string; isGroup: boolean }) => {
    if (saved.has(data.number)) throw new Error("duplicate contact");
    const contact = { ...data, id: 1, profilePicUrl: undefined, update: jest.fn(), reload: jest.fn() };
    saved.set(data.number, contact);
    return contact;
  });
  (Contact.findOrCreate as jest.Mock).mockImplementation(async ({ where, defaults }: {
    where: { number: string }; defaults: { number: string; name: string; isGroup: boolean }
  }) => {
    const found = saved.get(where.number);
    if (found) return [found, false];
    const contact = { ...defaults, id: 1, profilePicUrl: undefined, update: jest.fn(), reload: jest.fn() };
    saved.set(where.number, contact);
    return [contact, true];
  });

  const result = await Promise.all([
    CreateOrUpdateContactService({ name: "Pengirim", number: "6281234", isGroup: false }),
    CreateOrUpdateContactService({ name: "Pengirim", number: "6281234", isGroup: false })
  ]);

  expect(result.map(c => c.id)).toEqual([1, 1]);
  expect(saved.size).toBe(1);
});

test("promotes a numeric placeholder to a sender name without overwriting a manual name", async () => {
  const saved: { id: number; number: string; name: string; isGroup: boolean; profilePicUrl?: string;
    update: jest.Mock; reload: jest.Mock } = {
    id: 7,
    number: "6281234",
    name: "6281234",
    isGroup: false,
    profilePicUrl: undefined,
    update: jest.fn(async (updates: { name?: string }) => {
      if (updates.name) saved.name = updates.name;
      return saved;
    }),
    reload: jest.fn(async () => saved)
  };
  (Contact.findOne as jest.Mock).mockResolvedValue(saved);

  const promoted = await CreateOrUpdateContactService({
    name: "Sari", number: "6281234", isGroup: false
  });
  expect(promoted.name).toBe("Sari");

  saved.name = "Nama manual";
  const kept = await CreateOrUpdateContactService({
    name: "Nama WhatsApp lain", number: "6281234", isGroup: false
  });
  expect(kept.name).toBe("Nama manual");
});
