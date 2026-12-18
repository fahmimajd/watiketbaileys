import { forSocketAccounts } from "../../libs/socket";
import type Whatsapp from "../../models/Whatsapp";
import ShowWhatsAppService from "./ShowWhatsAppService";
import { canSeeConnection, connectionStatus } from "./ConnectionAccess";

const pairingRequests = new Map<number, { accountId: number }>();

export const requestPairing = (id: number, accountId: number): void => {
  pairingRequests.set(id, { accountId });
};

export const endPairing = async (id: number): Promise<void> => {
  const request = pairingRequests.get(id);
  if (!request) return;
  pairingRequests.delete(id);
  await forSocketAccounts((socket, actor) => {
    if (actor.profile === "admin" && actor.id === request.accountId) {
      socket.emit("whatsappPairing", { id, qrcode: "", complete: true });
    }
  });
};

export const hasPairing = (id: number): boolean => pairingRequests.has(id);

export const ownsPairing = (id: number, accountId: number): boolean =>
  pairingRequests.get(id)?.accountId === accountId;

export const publishConnectionStatus = async (whatsapp: Whatsapp): Promise<void> => {
  const request = pairingRequests.get(whatsapp.id);
  const current = await ShowWhatsAppService(whatsapp.id);
  const session = connectionStatus(current);
  const complete = current.status === "CONNECTED" || current.status === "DISCONNECTED" || current.status === "TIMEOUT";
  await forSocketAccounts((socket, actor) => {
    if (canSeeConnection(actor, current)) socket.emit("whatsappSession", { action: "update", session });
    if (request && pairingRequests.get(current.id) === request && actor.profile === "admin" && request.accountId === actor.id) {
      socket.emit("whatsappPairing", {
        id: current.id,
        qrcode: current.status === "qrcode" ? current.qrcode : "",
        complete
      });
    }
  });
  if (complete && pairingRequests.get(current.id) === request) pairingRequests.delete(current.id);
};
