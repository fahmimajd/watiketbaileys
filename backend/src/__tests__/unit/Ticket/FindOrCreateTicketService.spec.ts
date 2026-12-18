import Contact from "../../../models/Contact";
import Ticket from "../../../models/Ticket";
import FindOrCreateTicketService from "../../../services/TicketServices/FindOrCreateTicketService";
import ShowTicketService from "../../../services/TicketServices/ShowTicketService";

jest.mock("../../../models/Contact", () => ({ __esModule: true, default: { findByPk: jest.fn() } }));
jest.mock("../../../models/Whatsapp", () => ({ __esModule: true, default: { findByPk: jest.fn().mockResolvedValue({ id: 3 }) } }));
jest.mock("../../../models/Ticket", () => ({ __esModule: true, default: {
  findOne: jest.fn(), create: jest.fn(), sequelize: { transaction: jest.fn() }
} }));
jest.mock("../../../services/TicketServices/ShowTicketService");
jest.mock("../../../libs/socket", () => ({ publishTicketUpdate: jest.fn() }));

type StoredTicket = {
  id: number;
  contactId: number;
  whatsappId: number;
  status: string;
  updatedAt: Date;
  update: jest.Mock;
};

test("simultaneous photos from one contact reuse the same open ticket", async () => {
  const stored: StoredTicket[] = [];
  let releaseLock: (() => void) | undefined;
  let previous = Promise.resolve();

  (Ticket.sequelize!.transaction as jest.Mock).mockImplementation(async (_options: unknown, fn: (transaction: unknown) => Promise<unknown>) => {
    const context = { LOCK: { UPDATE: "UPDATE", SHARE: "SHARE" }, acquire: async () => {
      const ahead = previous;
      let release!: () => void;
      previous = new Promise<void>(resolve => { release = resolve; });
      await ahead;
      releaseLock = release;
    } };
    try {
      return await fn(context);
    } finally {
      releaseLock?.();
    }
  });
  (Contact.findByPk as jest.Mock).mockImplementation(async (_id: number, options: { transaction: { acquire: () => Promise<void> } }) => {
    await options.transaction.acquire();
    return { id: 7 };
  });
  (Ticket.findOne as jest.Mock).mockImplementation(async ({ where }: { where: { contactId: number; whatsappId: number; status?: unknown } }) => {
    const found = stored.find(t => t.contactId === where.contactId && t.whatsappId === where.whatsappId &&
      (!where.status || t.status === "open" || t.status === "pending"));
    await new Promise<void>(resolve => setImmediate(resolve));
    return found || null;
  });
  (Ticket.create as jest.Mock).mockImplementation(async (data: { contactId: number; whatsappId: number; status: string }) => {
    const ticket: StoredTicket = {
      ...data, id: stored.length + 1, updatedAt: new Date(),
      update: jest.fn(async (values: Partial<StoredTicket>) => Object.assign(ticket, values))
    };
    stored.push(ticket);
    return ticket;
  });
  (ShowTicketService as jest.Mock).mockImplementation(async (id: number) => stored.find(t => t.id === id));

  // The contact fixture needs only its ID; every other property belongs to the database model.
  const contact = { id: 7 } as Contact;
  const tickets = await Promise.all([
    FindOrCreateTicketService(contact, 3, 1),
    FindOrCreateTicketService(contact, 3, 1)
  ]);

  expect(tickets.map(t => t.id)).toEqual([1, 1]);
  expect(stored).toHaveLength(1);
});
