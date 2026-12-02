import { Router } from "express";
import multer from "multer";
import isAuth from "../middleware/isAuth";
import uploadConfig from "../config/upload";

import ShowTicketService from "../services/TicketServices/ShowTicketService";
import * as MessageController from "../controllers/MessageController";

const messageRoutes = Router();

const upload = multer(uploadConfig);

messageRoutes.get("/messages/:ticketId", isAuth, MessageController.index);

messageRoutes.post(
  "/messages/:ticketId",
  isAuth,
  async (req, res, next) => {
    try {
      res.locals.ticket = await ShowTicketService(req.params.ticketId);
      next();
    } catch (err) {
      next(err);
    }
  },
  upload.array("medias"),
  MessageController.store
);

messageRoutes.delete("/messages/:messageId", isAuth, MessageController.remove);

messageRoutes.post("/messages/:ticketId/read", isAuth, MessageController.markAsRead);
messageRoutes.post("/messages/:messageId/retry-media", isAuth, MessageController.retryMedia);

export default messageRoutes;
