import AppError from "../../errors/AppError";
import type Whatsapp from "../../models/Whatsapp";
import type { TicketActor } from "../TicketServices/TicketAccess";

export const parseConnectionId = (value: string): number => {
  const id = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw new AppError("ERR_NO_WAPP_FOUND", 404);
  return id;
};

export const canSeeConnection = (actor: TicketActor, whatsapp: Whatsapp): boolean =>
  actor.profile === "admin" || whatsapp.isDefault || actor.whatsappId === whatsapp.id ||
  whatsapp.queues.some(queue => actor.queueIds.includes(queue.id));

export const connectionStatus = ({ id, name, status, updatedAt, isDefault, battery, plugged }: Whatsapp) =>
  ({ id, name, status, updatedAt, isDefault, battery, plugged });

export const connectionConfig = (whatsapp: Whatsapp) => ({
  ...connectionStatus(whatsapp),
  greetingMessage: whatsapp.greetingMessage,
  farewellMessage: whatsapp.farewellMessage,
  queues: whatsapp.queues?.map(({ id, name, color, greetingMessage }) => ({ id, name, color, greetingMessage })) ?? []
});
