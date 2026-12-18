import { Request, Response } from "express";
import { SerializeUser } from "../helpers/SerializeUser";
import { disconnectBrowserSockets } from "../libs/socket";

import AuthUserService from "../services/UserServices/AuthUserService";
import { ClearRefreshToken, SendMediaAccess, SendRefreshToken } from "../helpers/SendRefreshToken";
import { closeBrowserSession, renewBrowserSession } from "../services/AuthServices/BrowserSessions";

export const store = async (req: Request, res: Response): Promise<Response> => {
  const { email, password } = req.body;

  const { token, sessionId, serializedUser, refreshToken } = await AuthUserService({
    email,
    password
  });

  SendRefreshToken(res, refreshToken);
  SendMediaAccess(res, token);

  return res.status(200).json({
    token,
    sessionId,
    user: serializedUser
  });
};

export const update = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { user, token, refreshToken, sessionId } = await renewBrowserSession(req.cookies.jrt);
  SendRefreshToken(res, refreshToken);
  SendMediaAccess(res, token);
  return res.json({ token, sessionId, user: SerializeUser(user) });
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const sid = await closeBrowserSession(req.cookies.jrt);
  if (sid) disconnectBrowserSockets([sid]);
  ClearRefreshToken(res);

  return res.send();
};
