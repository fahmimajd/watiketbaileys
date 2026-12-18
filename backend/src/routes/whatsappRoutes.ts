import express from "express";
import isAuth from "../middleware/isAuth";
import requireAdmin from "../middleware/requireAdmin";

import * as WhatsAppController from "../controllers/WhatsAppController";

const whatsappRoutes = express.Router();

whatsappRoutes.get("/whatsapp/", isAuth, WhatsAppController.index);

whatsappRoutes.post("/whatsapp/", isAuth, requireAdmin, WhatsAppController.store);

whatsappRoutes.get("/whatsapp/:whatsappId", isAuth, requireAdmin, WhatsAppController.show);

whatsappRoutes.put("/whatsapp/:whatsappId", isAuth, requireAdmin, WhatsAppController.update);

whatsappRoutes.delete(
  "/whatsapp/:whatsappId",
  isAuth,
  requireAdmin,
  WhatsAppController.remove
);

export default whatsappRoutes;
