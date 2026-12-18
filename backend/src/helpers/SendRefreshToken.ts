import { CookieOptions, Response } from "express";

const refreshCookie: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax"
};

const mediaCookie: CookieOptions = { ...refreshCookie, path: "/public", maxAge: 15 * 60 * 1000 };

export const ClearRefreshToken = (res: Response): void => {
  res.clearCookie("jrt", refreshCookie);
  const { maxAge, ...options } = mediaCookie;
  res.clearCookie("mediaAccess", options);
};

export const SendRefreshToken = (res: Response, token: string): void => {
  res.cookie("jrt", token, refreshCookie);
};

export const SendMediaAccess = (res: Response, accessToken: string): void => {
  res.cookie("mediaAccess", accessToken, mediaCookie);
};
