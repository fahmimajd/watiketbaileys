const { JWT_SECRET, JWT_REFRESH_SECRET } = process.env;

if (!JWT_SECRET?.trim() || !JWT_REFRESH_SECRET?.trim() ||
    JWT_SECRET === JWT_REFRESH_SECRET ||
    (process.env.NODE_ENV === "production" &&
      (JWT_SECRET.length < 32 || JWT_REFRESH_SECRET.length < 32))) {
  throw new Error("Configure distinct JWT_SECRET and JWT_REFRESH_SECRET (at least 32 characters each in production)");
}

export const frontendOrigin = process.env.FRONTEND_URL
  ? new URL(process.env.FRONTEND_URL).origin
  : undefined;

export const acceptsFrontendOrigin = (origin: string | undefined): boolean =>
  origin === undefined || origin === frontendOrigin;

export default {
  secret: JWT_SECRET,
  expiresIn: "15m" as const,
  refreshSecret: JWT_REFRESH_SECRET,
  refreshExpiresIn: 7 * 24 * 60 * 60
};
