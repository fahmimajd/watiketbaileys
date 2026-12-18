import "./bootstrap";
import "reflect-metadata";
import "express-async-errors";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import * as Sentry from "@sentry/node";

import "./database";
import { frontendOrigin } from "./config/auth";
import AppError from "./errors/AppError";
import routes from "./routes";
import { logger } from "./utils/logger";
import serveMessageMedia from "./middleware/serveMessageMedia";

Sentry.init({ dsn: process.env.SENTRY_DSN });

const app = express();

app.use(
  cors({
    credentials: true,
    origin: frontendOrigin || false
  })
);
app.use(cookieParser());
app.use(express.json());
app.use(Sentry.Handlers.requestHandler());
// This public filename must never resolve into writable message storage.
const defaultAvatar = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAAAAAByaaZbAAAAXUlEQVR4nO3SMQ6AMAxD0Zz0n52jsLAQKremRUJVPPstceIwEwU2AlwZBSBEA4ASCwBIsSf4/qz+0v4vyRR4C8zh3OcDLTLI/YeIXj+L6PaTmAPt/l3MgZEU+Ac4AVVGO+J0TSSlAAAAAElFTkSuQmCC", "base64");
app.get("/public/default-avatar.png", (_req, res) => res.type("png").send(defaultAvatar));
app.get("/public/:filename", serveMessageMedia);
app.use(routes);

app.use(Sentry.Handlers.errorHandler());

app.use(async (err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    logger.warn(err);
    return res.status(err.statusCode).json({ error: err.message });
  }

  logger.error(err);
  return res.status(500).json({ error: "Internal server error" });
});

export default app;
