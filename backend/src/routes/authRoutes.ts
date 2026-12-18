import { Router } from "express";
import * as SessionController from "../controllers/SessionController";
import * as UserController from "../controllers/UserController";
import { acceptsFrontendOrigin } from "../config/auth";
import AppError from "../errors/AppError";

const authRoutes = Router();

authRoutes.use((req, _res, next) => {
  if (!acceptsFrontendOrigin(req.get("origin"))) {
    throw new AppError("ERR_ORIGIN_NOT_ALLOWED", 403);
  }
  next();
});

authRoutes.post("/signup", UserController.signup);

authRoutes.post("/login", SessionController.store);

authRoutes.post("/refresh_token", SessionController.update);

authRoutes.delete("/logout", SessionController.remove);

export default authRoutes;
