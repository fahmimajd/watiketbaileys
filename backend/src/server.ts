import gracefulShutdown from "http-graceful-shutdown";
import app from "./app";
import { initIO } from "./libs/socket";
import { stopWhatsAppSessions } from "./libs/wbot-baileys";
import { logger } from "./utils/logger";
import { StartAllWhatsAppsSessions } from "./services/WbotServices/StartAllWhatsAppsSessions";
import { cleanupExpiredFailedMediaRecovery } from "./services/WbotServices/SaveFailedMediaRecovery";

const server = app.listen(process.env.PORT, () => {
  logger.info(`Server started on port: ${process.env.PORT}`);
});

const io = initIO(server);
StartAllWhatsAppsSessions();
const sweepRecovery = () => cleanupExpiredFailedMediaRecovery().catch(err => logger.error(err));
void sweepRecovery();
const recoverySweep = setInterval(sweepRecovery, 60 * 60 * 1000);
const stop = () => {
  clearInterval(recoverySweep);
  io.disconnectSockets();
  void stopWhatsAppSessions();
};
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
gracefulShutdown(server, { timeout: 50000, onShutdown: stopWhatsAppSessions });
