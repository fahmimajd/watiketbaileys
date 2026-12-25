import { Router } from "express";
import multer from "multer";
import isAuth from "../middleware/isAuth";
import uploadConfig from "../config/upload";

import ShowTicketService from "../services/TicketServices/ShowTicketService";
import { loadTicketActor } from "../services/TicketServices/TicketAccess";
import { assertTicketWork } from "../services/TicketServices/WithTicketWork";
import * as MessageController from "../controllers/MessageController";

const messageRoutes = Router();

const upload = multer(uploadConfig);

messageRoutes.get("/messages/:ticketId", isAuth, MessageController.index);

messageRoutes.post(
  "/messages/:ticketId",
  isAuth,
  async (req, _res, next) => {
    const actor = await loadTicketActor(req.user.id);
    const ticket = await ShowTicketService(req.params.ticketId, actor);
    assertTicketWork(actor, ticket);
    next();
  },
  upload.array("medias"),
  MessageController.store
);

messageRoutes.delete("/messages/:messageId", isAuth, MessageController.remove);

messageRoutes.post("/messages/:ticketId/read", isAuth, MessageController.markAsRead);
messageRoutes.post("/messages/:messageId/retry-media", isAuth, MessageController.retryMedia);
messageRoutes.put("/messages/:messageId/reaction", isAuth, MessageController.react);

export default messageRoutes;
