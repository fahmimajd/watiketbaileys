import { Request, Response } from "express";
import { publishAdminEvent } from "../libs/socket";

import CheckSettingsHelper from "../helpers/CheckSettings";
import AppError from "../errors/AppError";

import CreateUserService from "../services/UserServices/CreateUserService";
import ListUsersService from "../services/UserServices/ListUsersService";
import UpdateUserService from "../services/UserServices/UpdateUserService";
import ShowUserService from "../services/UserServices/ShowUserService";
import DeleteUserService from "../services/UserServices/DeleteUserService";
import { loadTicketActor } from "../services/TicketServices/TicketAccess";
import { assertAdmin } from "../middleware/requireAdmin";
import { SerializeUser } from "../helpers/SerializeUser";

type IndexQuery = {
  searchParam: string;
  pageNumber: string;
};

export const index = async (req: Request, res: Response): Promise<Response> => {
  const { searchParam, pageNumber } = req.query as IndexQuery;
  const actor = await loadTicketActor(req.user.id);

  const { users, count, hasMore } = await ListUsersService({
    routingOnly: actor.profile !== "admin",
    searchParam,
    pageNumber
  });

  return res.json({ users, count, hasMore });
};

export const signup = async (req: Request, res: Response): Promise<Response> => {
  if ((await CheckSettingsHelper("userCreation")) !== "enabled") {
    throw new AppError("ERR_USER_CREATION_DISABLED", 403);
  }

  const { email, password, name } = req.body;
  const user = await CreateUserService({ email, password, name });
  await publishAdminEvent("user", { action: "create", user });
  return res.status(200).json(user);
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  await assertAdmin(req.user.id);

  const { email, password, name, profile, queueIds, whatsappId } = req.body;

  const user = await CreateUserService({
    email,
    password,
    name,
    profile,
    queueIds,
    whatsappId
  });

  await publishAdminEvent("user", { action: "create", user });

  return res.status(200).json(user);
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  const { userId } = req.params;
  const actor = await loadTicketActor(req.user.id);
  if (actor.profile !== "admin" && String(actor.id) !== userId) throw new AppError("ERR_NO_USER_FOUND", 404);

  const user = await ShowUserService(userId);

  return res.status(200).json(SerializeUser(user));
};

export const update = async (
  req: Request,
  res: Response
): Promise<Response> => {
  await assertAdmin(req.user.id);

  const { userId } = req.params;
  const userData = req.body;

  const user = await UpdateUserService({ userData, userId });

  await publishAdminEvent("user", { action: "update", user });

  return res.status(200).json(user);
};

export const remove = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const { userId } = req.params;

  await assertAdmin(req.user.id);

  await DeleteUserService(userId);

  await publishAdminEvent("user", { action: "delete", userId });

  return res.status(200).json({ message: "User deleted" });
};
