import { initWbot, removeWbot, resetWbotAuth, withConnectionLifecycle } from "../../libs/wbot";
import Whatsapp from "../../models/Whatsapp";
import { endPairing, publishConnectionStatus, requestPairing } from "../WhatsappService/ConnectionEvents";
import { logger } from "../../utils/logger";
import ShowWhatsAppService from "../WhatsappService/ShowWhatsAppService";

export const StartWhatsAppSession = async (
  connection: Whatsapp,
  requesterId?: number,
  reset = false
): Promise<void> => withConnectionLifecycle(connection.id, async () => {
  const whatsapp = await ShowWhatsAppService(connection.id);
  if (reset) await resetWbotAuth(whatsapp);
  else await removeWbot(whatsapp.id);
  try {
    await whatsapp.update({ status: "OPENING", qrcode: "" });
    if (requesterId !== undefined) requestPairing(whatsapp.id, requesterId);
    await publishConnectionStatus(whatsapp);
    await initWbot(whatsapp);
  } catch (err) {
    logger.error(err);
    try {
      await whatsapp.update({ status: "DISCONNECTED", qrcode: "" });
      await publishConnectionStatus(whatsapp);
    } catch (statusError) {
      logger.error(statusError);
    } finally {
      await endPairing(whatsapp.id);
    }
    if (reset) throw err;
  }
});
