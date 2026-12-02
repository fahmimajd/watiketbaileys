import gracefulShutdown from "http-graceful-shutdown";
import app from "./app";
import { initIO } from "./libs/socket";
import { logger } from "./utils/logger";
import { StartAllWhatsAppsSessions } from "./services/WbotServices/StartAllWhatsAppsSessions";
import { cleanupExpiredFailedMediaRecovery } from "./services/WbotServices/SaveFailedMediaRecovery";

const server = app.listen(process.env.PORT, () => {
  logger.info(`Server started on port: ${process.env.PORT}`);
});

initIO(server);
StartAllWhatsAppsSessions();
const sweepRecovery = () => cleanupExpiredFailedMediaRecovery().catch(err => logger.error(err));
void sweepRecovery();
const recoverySweep = setInterval(sweepRecovery, 60 * 60 * 1000);
server.on("close", () => clearInterval(recoverySweep));
gracefulShutdown(server);
