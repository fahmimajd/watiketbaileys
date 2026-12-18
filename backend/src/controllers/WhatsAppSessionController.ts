import { Request, Response } from "express";
import { removeWbot, withConnectionLifecycle } from "../libs/wbot";
import { logger } from "../utils/logger";
import ShowWhatsAppService from "../services/WhatsappService/ShowWhatsAppService";
import { StartWhatsAppSession } from "../services/WbotServices/StartWhatsAppSession";
import AppError from "../errors/AppError";
import { ownsPairing, publishConnectionStatus } from "../services/WhatsappService/ConnectionEvents";
import { parseConnectionId } from "../services/WhatsappService/ConnectionAccess";

const show = async (req: Request, res: Response): Promise<Response> => {
  const id = parseConnectionId(req.params.whatsappId);
  return withConnectionLifecycle(id, async () => {
    const whatsapp = await ShowWhatsAppService(id);
    if (!ownsPairing(id, Number(req.user.id))) throw new AppError("ERR_NO_WAPP_FOUND", 404);
    return res.set("Cache-Control", "no-store").json({ qrcode: whatsapp.status === "qrcode" ? whatsapp.qrcode : "" });
  });
};

const store = async (req: Request, res: Response): Promise<Response> => {
  const whatsapp = await ShowWhatsAppService(parseConnectionId(req.params.whatsappId));

  void StartWhatsAppSession(whatsapp, Number(req.user.id)).catch(err => logger.error(err));

  return res.status(200).json({ message: "Starting session." });
};

const update = async (req: Request, res: Response): Promise<Response> => {
  const whatsapp = await ShowWhatsAppService(parseConnectionId(req.params.whatsappId));

  await StartWhatsAppSession(whatsapp, Number(req.user.id), true);

  return res.status(200).json({ message: "Starting session." });
};

const remove = async (req: Request, res: Response): Promise<Response> => {
  const id = parseConnectionId(req.params.whatsappId);
  return withConnectionLifecycle(id, async () => {
    const whatsapp = await ShowWhatsAppService(id);
    const markDisconnected = async () => {
      await whatsapp.update({ status: "DISCONNECTED", qrcode: "" });
      await publishConnectionStatus(whatsapp);
    };
    try {
      await removeWbot(id, true);
    } catch (err) {
      await markDisconnected().catch(statusError => logger.error(statusError));
      throw err;
    }
    await markDisconnected();
    return res.status(200).json({ message: "Session disconnected." });
  });
};

export default { show, store, remove, update };
