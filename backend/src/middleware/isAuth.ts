import { Request, Response, NextFunction } from "express";
import { accessIdentity, assertLiveAccess } from "../services/AuthServices/BrowserSessions";

export const accessClaims = async (token?: string): Promise<Request["user"]> => {
  const claims = accessIdentity(token);
  return { id: String(claims.id), profile: await assertLiveAccess(claims) };
};

const isAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  req.user = await accessClaims(req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]);
  next();
};

export default isAuth;
