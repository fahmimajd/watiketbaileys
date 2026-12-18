import { randomUUID } from "crypto";
import { Op, Transaction } from "sequelize";
import { sign, verify } from "jsonwebtoken";
import authConfig from "../../config/auth";
import AppError from "../../errors/AppError";
import BrowserSession from "../../models/BrowserSession";
import User from "../../models/User";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const expired = () => new AppError("ERR_SESSION_EXPIRED", 401);

interface Claims {
  id: number;
  sid: string;
  exp: number;
}

const readClaims = (token: unknown, refresh: boolean): Claims & { nonce: string } => {
  try {
    if (typeof token !== "string") throw expired();
    const claims = verify(token, refresh ? authConfig.refreshSecret : authConfig.secret, {
      algorithms: ["HS256"], ignoreExpiration: !refresh
    });
    if (typeof claims === "string" || !Number.isSafeInteger(claims.id) || claims.id <= 0 ||
        typeof claims.sid !== "string" || !uuid.test(claims.sid) || !Number.isSafeInteger(claims.exp) ||
        (refresh && (typeof claims.nonce !== "string" || !uuid.test(claims.nonce)))) throw expired();
    return claims as Claims & { nonce: string };
  } catch {
    throw expired();
  }
};

export const accessIdentity = (token: unknown): Claims => readClaims(token, false);

export const assertLiveAccess = async ({ sid, id, exp }: Claims): Promise<string> => {
  const session = await BrowserSession.findOne({
    attributes: ["id"], where: { id: sid, userId: id, expiresAt: { [Op.gt]: new Date() } },
    include: [{ model: User, attributes: ["profile"], required: true }]
  });
  if (!session) throw expired();
  if (Date.now() >= exp * 1000) throw new AppError("ERR_SESSION_EXPIRED", 403);
  return session.user.profile;
};

const rotate = async (id: number, transaction: Transaction, session?: BrowserSession) => {
  const sid = session?.id ?? randomUUID();
  const nonce = randomUUID();
  const exp = Math.floor(Date.now() / 1000) + authConfig.refreshExpiresIn;
  const expiresAt = new Date(exp * 1000);
  if (session) await session.update({ nonce, expiresAt }, { transaction });
  else await BrowserSession.create({ id: sid, userId: id, nonce, expiresAt }, { transaction });
  return {
    sessionId: sid,
    token: sign({ id, sid, jti: nonce }, authConfig.secret, { expiresIn: authConfig.expiresIn }),
    refreshToken: sign({ id, sid, nonce, exp }, authConfig.refreshSecret)
  };
};

export const openBrowserSession = async (id: number, transaction: Transaction) => {
  await BrowserSession.destroy({ where: { userId: id, expiresAt: { [Op.lte]: new Date() } }, transaction });
  return rotate(id, transaction);
};

export const renewBrowserSession = async (token: unknown) => {
  const claims = readClaims(token, true);
  return User.sequelize!.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async transaction => {
    const locked = await User.findByPk(claims.id, { attributes: ["id"], transaction, lock: transaction.LOCK.UPDATE });
    if (!locked) throw expired();
    const session = await BrowserSession.findByPk(claims.sid, { transaction, lock: transaction.LOCK.UPDATE });
    if (!session || session.userId !== claims.id || session.expiresAt.getTime() <= Date.now()) throw expired();
    if (session.nonce !== claims.nonce) throw new AppError("ERR_REFRESH_ROTATED", 409);
    const user = await User.findByPk(claims.id, { include: ["queues", "whatsapp"], transaction });
    if (!user) throw expired();
    return { user, ...await rotate(user.id, transaction, session) };
  });
};

export const retireAccountSessions = async (userIds: number[], transaction: Transaction): Promise<string[]> => {
  if (!userIds.length) return [];
  const where = { userId: userIds };
  const sessions = await BrowserSession.findAll({ where, attributes: ["id"], transaction, lock: transaction.LOCK.UPDATE });
  await BrowserSession.destroy({ where, transaction });
  return sessions.map(session => session.id);
};

export const closeBrowserSession = async (token: unknown): Promise<string | undefined> => {
  let claims: Claims;
  try {
    claims = readClaims(token, true);
  } catch {
    return;
  }
  return User.sequelize!.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async transaction => {
    const user = await User.findByPk(claims.id, { attributes: ["id"], transaction, lock: transaction.LOCK.UPDATE });
    if (!user) return;
    const removed = await BrowserSession.destroy({ where: { id: claims.sid, userId: claims.id }, transaction });
    if (removed) return claims.sid;
  });
};
