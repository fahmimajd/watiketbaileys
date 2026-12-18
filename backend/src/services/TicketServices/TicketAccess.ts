import { Op, Transaction, WhereOptions } from "sequelize";
import AppError from "../../errors/AppError";
import Queue from "../../models/Queue";
import Ticket from "../../models/Ticket";
import User from "../../models/User";
import UserQueue from "../../models/UserQueue";

export interface TicketActor {
  id: number;
  profile: string;
  queueIds: number[];
  whatsappId?: number | null;
}

export type TicketScope = Pick<Ticket, "status" | "userId" | "queueId">;
type ReadRule = {
  status: string;
  userId?: number | null;
  queueId?: number | null;
};

export const findTicketActor = async (id: string | number, transaction?: Transaction): Promise<TicketActor | null> => {
  const user = await User.findByPk(id, {
    transaction,
    attributes: ["id", "profile", "whatsappId"],
    include: [{ model: Queue, attributes: ["id"], through: { attributes: [] } }]
  });
  return user && { id: user.id, profile: user.profile, queueIds: user.queues.map(queue => queue.id), whatsappId: user.whatsappId };
};

export const loadTicketActor = async (id: string | number, transaction?: Transaction): Promise<TicketActor> => {
  const actor = await findTicketActor(id, transaction);
  if (!actor) throw new AppError("ERR_SESSION_EXPIRED", 401);
  return actor;
};

const readRules = ({ id, queueIds }: TicketActor): ReadRule[] => {
  const rules: ReadRule[] = [
    { status: "open", userId: id },
    { status: "pending", userId: id },
    { status: "pending", userId: null, queueId: null },
    { status: "closed", userId: id, queueId: null }
  ];
  for (const queueId of queueIds) {
    rules.push({ status: "pending", userId: null, queueId }, { status: "closed", queueId });
  }
  return rules;
};

export const ticketVisibility = (actor: TicketActor): WhereOptions =>
  actor.profile === "admin" ? {} : { [Op.or]: readRules(actor) };

export const canReadTicket = (actor: TicketActor, ticket: TicketScope): boolean =>
  actor.profile === "admin" || readRules(actor).some(rule =>
    rule.status === ticket.status &&
    (rule.userId === undefined || rule.userId === ticket.userId) &&
    (rule.queueId === undefined || rule.queueId === ticket.queueId)
  );

export const canWorkTicket = (actor: TicketActor, ticket: TicketScope): boolean =>
  actor.profile === "admin" || (ticket.status === "open" && ticket.userId === actor.id);

export const canClaimTicket = (actor: TicketActor, ticket: TicketScope): boolean =>
  actor.profile === "admin" || (
    canReadTicket(actor, ticket) &&
    (ticket.status === "pending" || ticket.status === "closed") &&
    (ticket.queueId === null || actor.queueIds.includes(ticket.queueId))
  );

// Ownership writers lock accounts before contacts and tickets; membership editors lock the same accounts.
export const lockTicketAccounts = async (ids: (string | number | null | undefined)[], transaction: Transaction): Promise<void> => {
  const keys = [...new Set(ids.filter(id => id != null).map(Number))].sort((a, b) => a - b);
  for (const id of keys) await User.findByPk(id, { attributes: ["id"], transaction, lock: transaction.LOCK.UPDATE });
};

export const validateTicketRecipient = async (
  userId: number, queueId: number | null, transaction: Transaction
): Promise<void> => {
  const recipient = await User.findByPk(userId, { transaction, attributes: ["id"] });
  const membership = queueId === null || await UserQueue.findOne({
    where: { userId, queueId }, transaction
  });
  if (!recipient || !membership) throw new AppError("ERR_INVALID_TICKET_ASSIGNEE", 400);
};
