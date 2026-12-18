import * as Sentry from "@sentry/node";
// Polyfill globalThis.crypto for Node < 18
// eslint-disable-next-line @typescript-eslint/no-var-requires
const __nodeCrypto = require("crypto");
if (!(global as any).crypto && __nodeCrypto?.webcrypto) {
  (global as any).crypto = __nodeCrypto.webcrypto;
}
import type { BaileysEventMap, BinaryNode, makeWASocket as createWASocket, SignalDataSet, WASocket } from "@whiskeysockets/baileys";
import { once } from "events";
import { promises as fs } from "fs";
import path from "path";
import uploadConfig from "../config/upload";
import AppError from "../errors/AppError";

import { getBaileysModule } from "./baileysLoader";

import Whatsapp from "../models/Whatsapp";
import { endPairing, hasPairing, publishConnectionStatus } from "../services/WhatsappService/ConnectionEvents";
import { logger } from "../utils/logger";
import wireBaileysMessageListeners from "../services/WbotServices/baileysMessageListener";
import { getRandomBrowserFingerprint, getReconnectDelay } from "../helpers/antiBan";

export type Session = WASocket & { id?: number };

interface Connection {
  socket: Session;
  closed: boolean;
  retry?: NodeJS.Timeout;
  retirement?: Promise<void>;
  stopWork: () => Promise<void>;
  isUnpairedQr: () => boolean;
}

const sessions = new Map<number, Connection>();
const lifecycle = new Map<number, Promise<unknown>>();
const versionLookups = new Set<AbortController>();
const expiredUnpairedQr = new Set<number>();
let stopping: Promise<void> | undefined;

export const withConnectionLifecycle = async <T>(id: number, work: () => Promise<T>): Promise<T> => {
  const previous = lifecycle.get(id);
  const run = () => {
    if (stopping) throw new AppError("ERR_WHATSAPP_SHUTTING_DOWN", 503);
    return work();
  };
  const next = previous ? previous.then(run, run) : Promise.resolve().then(run);
  lifecycle.set(id, next);
  try {
    return await next;
  } finally {
    if (lifecycle.get(id) === next) lifecycle.delete(id);
  }
};

type MakeWASocketFn = typeof createWASocket;

const contains = (root: string, child: string): boolean => {
  const relative = path.relative(root, child);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(`..${path.sep}`);
};

const canonicalPath = async (directory: string): Promise<string> => {
  try {
    return await fs.realpath(directory);
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
  const entry = await fs.lstat(directory).catch(err => {
    if (err.code !== "ENOENT") throw err;
  });
  if (entry) throw new AppError("ERR_INVALID_WHATSAPP_AUTH_ROOT", 409);
  return path.join(await canonicalPath(path.dirname(directory)), path.basename(directory));
};

const mappedAuthDir = async (id: number, mappedIds: Set<string>): Promise<string | undefined> => {
  const { BAILEYS_AUTH_ROOT: root, BAILEYS_AUTH_DIR: legacy } = process.env;
  if (!mappedIds.has(String(id))) return undefined;
  if (!root || !path.isAbsolute(root)) throw new AppError("ERR_INVALID_WHATSAPP_AUTH_ROOT", 409);
  const privateRoot = await fs.realpath(root);
  const dir = path.join(privateRoot, String(id));
  const defaults = (await fs.readdir(process.cwd())).filter(entry => /^\.baileys-[1-9]\d*$/.test(entry));
  const protectedPaths = [uploadConfig.directory, ".wwebjs_auth", ...(legacy ? [legacy] : [])]
    .map(directory => path.resolve(directory)).concat(defaults.map(directory => path.join(process.cwd(), directory)));
  const canonical = await Promise.all(protectedPaths.map(canonicalPath));
  if ([...protectedPaths, ...canonical].some(protectedPath => contains(protectedPath, dir) || contains(dir, protectedPath))) {
    throw new AppError("ERR_INVALID_WHATSAPP_AUTH_ROOT", 409);
  }
  try {
    if (!(await fs.lstat(dir)).isDirectory()) throw new AppError("ERR_INVALID_WHATSAPP_AUTH_ROOT", 409);
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
  return dir;
};

export const resetWbotAuth = async (whatsapp: Whatsapp): Promise<void> => {
  const ids = new Set(process.env.BAILEYS_AUTH_CONNECTION_IDS?.split(",").map(id => id.trim()));
  const dir = await mappedAuthDir(whatsapp.id, ids);
  if (!dir) throw new AppError("ERR_WHATSAPP_AUTH_NOT_MAPPED", 409);
  try {
    await removeWbot(whatsapp.id);
    await fs.rm(dir, { recursive: true, force: true });
  } catch (err) {
    await whatsapp.update({ status: "DISCONNECTED", qrcode: "" });
    await publishConnectionStatus(whatsapp);
    throw err;
  }
};

export const initWbot = async (whatsapp: Whatsapp, attempts = 0): Promise<Session> => {
  if (stopping) throw new AppError("ERR_WHATSAPP_SHUTTING_DOWN", 503);
  const baileys = await getBaileysModule();
  const makeWASocket =
    baileys.makeWASocket ||
    (typeof baileys.default === "function"
      ? (baileys.default as MakeWASocketFn)
      : (baileys.default as { makeWASocket?: MakeWASocketFn } | undefined)?.makeWASocket);
  if (!makeWASocket) {
    throw new Error("makeWASocket export not found in Baileys module");
  }
  const { useMultiFileAuthState, DisconnectReason, fetchLatestWaWebVersion } = baileys;

  const { id } = whatsapp;
  expiredUnpairedQr.delete(id);
  let acceptingWrites = true;
  let stopIntake: (() => void) | undefined;
  let draining: Promise<void> | undefined;
  const admitted = new Set<Promise<void>>();
  const track = (pending: Promise<void>) => {
    admitted.add(pending);
    const done = () => { admitted.delete(pending); };
    void pending.then(done, done);
  };
  const writeAuth = async (write: () => void | Promise<void>): Promise<void> => {
    if (!acceptingWrites || stopping) return;
    const pending = Promise.resolve().then(write);
    track(pending);
    return pending;
  };
  // Lifecycle updates use the per-ID lock and cannot be part of the work it drains.
  const stopWork = () => {
    if (!draining) {
      acceptingWrites = false;
      stopIntake?.();
      draining = Promise.all(Array.from(admitted, work => work.catch(() => undefined))).then(() => undefined);
    }
    return draining;
  };
  let sock: Session | undefined;
  try {
    const ids = new Set(process.env.BAILEYS_AUTH_CONNECTION_IDS?.split(",").map(value => value.trim()));
    const mapped = await mappedAuthDir(id, ids);
    const legacy = process.env.BAILEYS_AUTH_DIR;
    if (mapped) await fs.mkdir(mapped, { recursive: true, mode: 0o700 });
    else if (legacy ? process.env.BAILEYS_AUTH_LEGACY_CONNECTION_ID !== String(id) : process.env.BAILEYS_AUTH_REQUIRE_MAPPING === "true") {
      throw new AppError("ERR_WHATSAPP_AUTH_NOT_MAPPED", 409);
    }
    const { state, saveCreds } = await useMultiFileAuthState(mapped || legacy || `.baileys-${id}`);
    const setKeys = async (data: SignalDataSet): Promise<void> => {
      // The bulk adapter rejects before sibling writes finish; track each file separately.
      const writes: Promise<void>[] = [];
      for (const category of Object.keys(data) as (keyof SignalDataSet)[]) {
        const entries = data[category];
        if (!entries) continue;
        for (const id of Object.keys(entries)) {
          writes.push(writeAuth(() => state.keys.set({ [category]: { [id]: entries[id] } })));
        }
      }
      await Promise.all(writes);
    };
    if (stopping) throw new AppError("ERR_WHATSAPP_SHUTTING_DOWN", 503);
    const lookup = new AbortController();
    versionLookups.add(lookup);
    const cancelled = once(lookup.signal, "abort").then(() => { throw new AppError("ERR_WHATSAPP_SHUTTING_DOWN", 503); });
    const { version } = await Promise.race([fetchLatestWaWebVersion({ signal: lookup.signal }), cancelled])
      .finally(() => versionLookups.delete(lookup));
    if (stopping) throw new AppError("ERR_WHATSAPP_SHUTTING_DOWN", 503);
    const session: Session = makeWASocket({
      version,
      auth: { ...state, keys: { ...state.keys, set: setKeys } },
      printQRInTerminal: false,
      browser: getRandomBrowserFingerprint(),
      connectTimeoutMs: 30000,
      syncFullHistory: false
    });
    sock = session;
    session.id = id;
    let sawQr = false;
    let paired = Boolean(state.creds.registered || state.creds.me?.id);
    stopIntake = wireBaileysMessageListeners(session, whatsapp, track);
    const entry: Connection = {
      socket: session, closed: false, stopWork,
      isUnpairedQr: () => sawQr && !paired && !state.creds.registered && !state.creds.me?.id
    };
    sessions.set(id, entry);

    session.ev.on("creds.update", update => {
      if (update.registered || update.me?.id) paired = true;
      return writeAuth(saveCreds).catch(err => logger.error(err));
    });

    const handleConnectionUpdate = ({ connection, lastDisconnect, qr }: BaileysEventMap["connection.update"]) => withConnectionLifecycle(id, async () => {
      if (sessions.get(id) !== entry || entry.retirement) return;
      try {
        if (qr) {
          if (!hasPairing(id)) {
            try {
              await removeWbot(id);
            } finally {
              await whatsapp.update({ status: "DISCONNECTED", qrcode: "" });
              await publishConnectionStatus(whatsapp);
            }
            return;
          }
          await whatsapp.update({ qrcode: qr, status: "qrcode", retries: 0 });
          await publishConnectionStatus(whatsapp);
        }

        if (connection === "connecting") {
          await whatsapp.update({ status: "OPENING" });
          await publishConnectionStatus(whatsapp);
        }

        if (connection === "open") {
          attempts = 0;
          try {
            await whatsapp.update({ status: "CONNECTED", qrcode: "", retries: 0 });
            await publishConnectionStatus(whatsapp);
          } finally {
            await endPairing(id);
          }
        }

        if (connection === "close") {
          await entry.stopWork();
          const error = lastDisconnect?.error;
          const statusCode = error && "output" in error ? error.output.statusCode : undefined;
          const shouldReconnect = !stopping && (statusCode === DisconnectReason.restartRequired ||
            ((state.creds.registered || state.creds.me?.id) && statusCode !== DisconnectReason.loggedOut &&
              statusCode !== DisconnectReason.connectionReplaced && statusCode !== DisconnectReason.forbidden &&
              statusCode !== DisconnectReason.multideviceMismatch));
          const status = shouldReconnect ? "OPENING" : statusCode === DisconnectReason.timedOut ? "TIMEOUT" : "DISCONNECTED";
          if (shouldReconnect) {
            const delay = getReconnectDelay(attempts);
            logger.info(`Reconnecting ${id} (attempt ${attempts + 1}) in ${delay}ms`);
            entry.retry = setTimeout(() => {
              void withConnectionLifecycle(id, async () => {
                if (sessions.get(id) !== entry) return;
                sessions.delete(id);
                try {
                  await initWbot(whatsapp, attempts + 1);
                } catch (err) {
                  try {
                    await whatsapp.update({ status: "DISCONNECTED", qrcode: "" });
                    await publishConnectionStatus(whatsapp);
                  } finally {
                    await endPairing(id);
                  }
                }
              }).catch(err => logger.error(err));
            }, delay).unref();
          } else {
            if (statusCode === DisconnectReason.timedOut && entry.isUnpairedQr()) expiredUnpairedQr.add(id);
            sessions.delete(id);
          }
          try {
            await whatsapp.update({ status, qrcode: "" });
            await publishConnectionStatus(whatsapp);
          } finally {
            if (!shouldReconnect) await endPairing(id);
          }
        }
      } catch (err) {
        Sentry.captureException(err);
        logger.error(err);
      }
    }).catch(err => { if (!stopping) logger.error(err); });
    session.ev.on("connection.update", update => {
      if (sessions.get(id) !== entry || entry.retirement || entry.closed) return;
      if (update.qr) sawQr = true;
      if (update.isNewLogin || update.connection === "open") paired = true;
      if (update.connection === "close") {
        entry.closed = true;
        void entry.stopWork();
      }
      return handleConnectionUpdate(update);
    });
    return session;
  } catch (err) {
    sessions.delete(id);
    await stopWork();
    if (sock) await sock.end(undefined);
    Sentry.captureException(err);
    logger.error(err);
    throw err;
  }
};

export const getWbot = (whatsappId: number): Session => {
  const entry = sessions.get(whatsappId);
  if (!entry || entry.closed || entry.retirement) throw new Error("ERR_WAPP_NOT_INITIALIZED");
  return entry.socket;
};

export const removeWbot = async (id: number, logout = false): Promise<void> => {
  const entry = sessions.get(id);
  if (entry?.retirement) return entry.retirement;
  const wasExpiredUnpairedQr = expiredUnpairedQr.delete(id);
  const retire = async () => {
    let confirmed = false;
    if (entry) {
      clearTimeout(entry.retry);
      const drained = entry.stopWork();
      if (logout && !entry.closed && !entry.isUnpairedQr()) {
        try {
          const { socket } = entry;
          const jid = socket.authState.creds.me?.id;
          if (jid) {
            // Baileys logout sends this IQ and closes without waiting for the server.
            const { S_WHATSAPP_NET, getBinaryNodeChild } = await getBaileysModule();
            const tag = socket.generateMessageTag();
            const reply: BinaryNode | Uint8Array | undefined = await socket.query({
              tag: "iq", attrs: { to: S_WHATSAPP_NET, type: "set", xmlns: "md", id: tag },
              content: [{ tag: "remove-companion-device", attrs: { jid, reason: "user_initiated" } }]
            }, 10000);
            confirmed = !!reply && "tag" in reply && reply.tag === "iq" && reply.attrs.type === "result" &&
              reply.attrs.id === tag && (reply.attrs.from === S_WHATSAPP_NET || reply.attrs.from === "s.whatsapp.net") &&
              !getBinaryNodeChild(reply, "error");
          }
        } catch {
          // Timeout, disconnect, and server rejection leave unlink unconfirmed.
        }
      }
      await drained;
    }
    try {
      try {
        if (entry && !entry.closed) await entry.socket.end(undefined);
      } finally {
        await endPairing(id);
      }
    } finally {
      if (sessions.get(id) === entry) sessions.delete(id);
      if (logout && !confirmed && !wasExpiredUnpairedQr && !entry?.isUnpairedQr()) {
        throw new AppError("ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED", 502);
      }
    }
  };
  const retirement = retire();
  if (entry) entry.retirement = retirement;
  return retirement;
};

export const stopWhatsAppSessions = (): Promise<void> => {
  if (!stopping) {
    stopping = Promise.resolve().then(async () => {
      const activeLifecycle = Array.from(lifecycle.values(), work => work.catch(() => undefined));
      const retirements = Array.from(sessions.keys(), async id => {
        await lifecycle.get(id)?.catch(() => undefined);
        await removeWbot(id).catch(err => logger.error(err));
      });
      await Promise.all([...activeLifecycle, ...retirements]);
    });
    for (const entry of sessions.values()) {
      clearTimeout(entry.retry);
      void entry.stopWork();
    }
    for (const lookup of versionLookups) lookup.abort();
  }
  return stopping;
};
