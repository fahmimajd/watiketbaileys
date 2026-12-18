import type { NextFunction, Request, Response } from "express";
import uploadConfig from "../config/upload";
import AppError from "../errors/AppError";
import Message from "../models/Message";
import Ticket from "../models/Ticket";
import { loadTicketActor, ticketVisibility } from "../services/TicketServices/TicketAccess";
import { accessClaims } from "./isAuth";

export default async function serveMessageMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
  const { filename } = req.params;
  res.set("Cache-Control", "private, no-store");
  if (!filename || filename.startsWith(".") || /[/\\:\x00-\x1f]/.test(filename)) {
    throw new AppError("ERR_MEDIA_NOT_FOUND", 404);
  }
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1] ?? req.cookies.mediaAccess;
  const actor = await loadTicketActor((await accessClaims(token)).id);
  const messages = await Message.findAll({
    attributes: ["mediaUrl"],
    where: { mediaUrl: filename },
    include: [{ model: Ticket, attributes: [], required: true, where: ticketVisibility(actor) }]
  });
  if (!messages.some(message => message.getDataValue("mediaUrl") === filename)) {
    throw new AppError("ERR_MEDIA_NOT_FOUND", 404);
  }
  res.set({ "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" });
  res.sendFile(filename, { root: uploadConfig.directory, cacheControl: false }, err => {
    if (!err) return;
    if (res.headersSent) return next(err);
    const status = (err as Error & { statusCode?: number }).statusCode;
    next(status === 404 || status === 416 ? new AppError("ERR_MEDIA_NOT_FOUND", status) : err);
  });
}
