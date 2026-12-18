import { NextFunction, Request, Response } from "express";
import AppError from "../errors/AppError";
import { loadTicketActor } from "../services/TicketServices/TicketAccess";

export const assertAdmin = async (userId: string | number): Promise<void> => {
  if ((await loadTicketActor(userId)).profile !== "admin") {
    throw new AppError("ERR_NO_PERMISSION", 403);
  }
};

export default async function requireAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  await assertAdmin(req.user.id);
  next();
}
