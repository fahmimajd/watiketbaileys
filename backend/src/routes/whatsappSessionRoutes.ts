import { Router } from "express";
import isAuth from "../middleware/isAuth";
import requireAdmin from "../middleware/requireAdmin";

import WhatsAppSessionController from "../controllers/WhatsAppSessionController";

const whatsappSessionRoutes = Router();

whatsappSessionRoutes.get("/whatsappsession/:whatsappId", isAuth, requireAdmin, WhatsAppSessionController.show);

whatsappSessionRoutes.post(
  "/whatsappsession/:whatsappId",
  isAuth,
  requireAdmin,
  WhatsAppSessionController.store
);

whatsappSessionRoutes.put(
  "/whatsappsession/:whatsappId",
  isAuth,
  requireAdmin,
  WhatsAppSessionController.update
);

whatsappSessionRoutes.delete(
  "/whatsappsession/:whatsappId",
  isAuth,
  requireAdmin,
  WhatsAppSessionController.remove
);

export default whatsappSessionRoutes;
