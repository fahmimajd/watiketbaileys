import { Router } from "express";
import isAuth from "../middleware/isAuth";
import requireAdmin from "../middleware/requireAdmin";

import * as QueueController from "../controllers/QueueController";

const queueRoutes = Router();

queueRoutes.get("/queue", isAuth, QueueController.index);

queueRoutes.post("/queue", isAuth, requireAdmin, QueueController.store);

queueRoutes.get("/queue/:queueId", isAuth, requireAdmin, QueueController.show);

queueRoutes.put("/queue/:queueId", isAuth, requireAdmin, QueueController.update);

queueRoutes.delete("/queue/:queueId", isAuth, requireAdmin, QueueController.remove);

export default queueRoutes;
