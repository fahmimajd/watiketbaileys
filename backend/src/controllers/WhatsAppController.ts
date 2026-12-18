import { Request, Response } from "express";
import { forSocketAccounts } from "../libs/socket";
import { logger } from "../utils/logger";
import { removeWbot, withConnectionLifecycle } from "../libs/wbot";
import { StartWhatsAppSession } from "../services/WbotServices/StartWhatsAppSession";

import CreateWhatsAppService from "../services/WhatsappService/CreateWhatsAppService";
import DeleteWhatsAppService from "../services/WhatsappService/DeleteWhatsAppService";
import ListWhatsAppsService from "../services/WhatsappService/ListWhatsAppsService";
import ShowWhatsAppService from "../services/WhatsappService/ShowWhatsAppService";
import UpdateWhatsAppService from "../services/WhatsappService/UpdateWhatsAppService";
import { loadTicketActor } from "../services/TicketServices/TicketAccess";
import { canSeeConnection, connectionConfig, connectionStatus, parseConnectionId } from "../services/WhatsappService/ConnectionAccess";

const refreshConnections = () => forSocketAccounts(socket => {
  socket.emit("whatsapp", { action: "refresh" });
});

interface WhatsappData {
  name: string;
  queueIds: number[];
  greetingMessage?: string;
  farewellMessage?: string;
  status?: string;
  isDefault?: boolean;
}

export const index = async (req: Request, res: Response): Promise<Response> => {
  const actor = await loadTicketActor(req.user.id);
  const whatsapps = await ListWhatsAppsService();
  return res.status(200).json(actor.profile === "admin"
    ? whatsapps.map(connectionConfig)
    : whatsapps.filter(whatsapp => canSeeConnection(actor, whatsapp)).map(connectionStatus));
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  const {
    name,
    status,
    isDefault,
    greetingMessage,
    farewellMessage,
    queueIds
  }: WhatsappData = req.body;

  const { whatsapp } = await CreateWhatsAppService({
    name,
    status,
    isDefault,
    greetingMessage,
    farewellMessage,
    queueIds
  });

  void StartWhatsAppSession(whatsapp, Number(req.user.id)).catch(err => logger.error(err));

  await refreshConnections();
  return res.status(200).json(connectionConfig(whatsapp));
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  const whatsapp = await ShowWhatsAppService(parseConnectionId(req.params.whatsappId));

  return res.status(200).json(connectionConfig(whatsapp));
};

export const update = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const whatsappId = parseConnectionId(req.params.whatsappId);
  const { name, isDefault, greetingMessage, farewellMessage, queueIds }: WhatsappData = req.body;

  const { whatsapp } = await UpdateWhatsAppService({
    whatsappData: { name, isDefault, greetingMessage, farewellMessage, queueIds },
    whatsappId
  });

  await refreshConnections();
  return res.status(200).json(connectionConfig(whatsapp));
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const id = parseConnectionId(req.params.whatsappId);

  await withConnectionLifecycle(id, async () => {
    await DeleteWhatsAppService(id);
    await removeWbot(id);
  });

  await refreshConnections();

  return res.status(200).json({ message: "Whatsapp deleted." });
};
