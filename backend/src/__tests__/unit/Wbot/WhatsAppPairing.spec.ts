import { promises as fs } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { promisify } from "util";
import type { Request, Response } from "express";
import uploadConfig from "../../../config/upload";
import { getBaileysModule } from "../../../libs/baileysLoader";
import { getWbot, removeWbot } from "../../../libs/wbot";
import { stopWhatsAppSessions } from "../../../libs/wbot-baileys";
import Whatsapp from "../../../models/Whatsapp";
import { StartWhatsAppSession } from "../../../services/WbotServices/StartWhatsAppSession";
import WhatsAppSessionController from "../../../controllers/WhatsAppSessionController";
import ShowWhatsAppService from "../../../services/WhatsappService/ShowWhatsAppService";
import { forSocketAccounts } from "../../../libs/socket";
import CreateOrUpdateContactService from "../../../services/ContactServices/CreateOrUpdateContactService";
import FindOrCreateTicketService from "../../../services/TicketServices/FindOrCreateTicketService";
import CreateMessageService from "../../../services/MessageServices/CreateMessageService";
import Message from "../../../models/Message";
import SaveFailedMediaRecovery from "../../../services/WbotServices/SaveFailedMediaRecovery";
import type { proto } from "@whiskeysockets/baileys";

jest.mock("../../../libs/baileysLoader");
jest.mock("../../../services/WhatsappService/ShowWhatsAppService");
jest.mock("../../../libs/socket", () => ({ forSocketAccounts: jest.fn() }));
jest.mock("../../../services/ContactServices/CreateOrUpdateContactService");
jest.mock("../../../services/TicketServices/FindOrCreateTicketService");
jest.mock("../../../services/MessageServices/CreateMessageService");
jest.mock("../../../services/WbotServices/SaveFailedMediaRecovery");

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
};

const fakeSocket = () => {
  type Update = { qr?: string; connection?: string; isNewLogin?: boolean; lastDisconnect?: { error: { output: { statusCode: number } } } };
  type MessageBatch = { messages: proto.IWebMessageInfo[] };
  type Events = {
    "connection.update": (event: Update) => Promise<void>;
    "creds.update": (update: { registered?: boolean }) => Promise<void>;
    "messages.upsert": (batch: MessageBatch) => Promise<void>;
  };
  const handlers: Partial<Events> = {};
  return {
    ev: { on: <T extends keyof Events>(event: T, callback: Events[T]) => { handlers[event] = callback; } },
    qr: (qr: string) => handlers["connection.update"]!({ qr }),
    close: (statusCode: number) => handlers["connection.update"]!({ connection: "close", lastDisconnect: { error: { output: { statusCode } } } }),
    open: () => handlers["connection.update"]!({ connection: "open" }),
    paired: () => handlers["connection.update"]!({ isNewLogin: true }),
    authState: makeAuth().state,
    creds: () => handlers["creds.update"]!({}),
    message: (id: string, message: proto.IMessage = { conversation: id }) =>
      handlers["messages.upsert"]!({ messages: [{ key: { id, remoteJid: "10000@s.whatsapp.net" }, message }] }),
    generateMessageTag: () => "synthetic-iq-1",
    query: jest.fn(),
    end: jest.fn(),
    logout: jest.fn()
  };
};

const makeAuth = (registered = false) => ({
  state: { creds: { registered, me: registered ? { id: "10001:17@s.whatsapp.net" } : undefined }, keys: { get: jest.fn(), set: jest.fn().mockResolvedValue(undefined) } },
  saveCreds: jest.fn().mockResolvedValue(undefined)
});

const mockTransport = (auth = makeAuth()) => {
  const makeWASocket = jest.fn();
  const downloadMediaMessage = jest.fn();
  const useMultiFileAuthState = jest.fn().mockResolvedValue(auth);
  const fetchLatestWaWebVersion = jest.fn().mockResolvedValue({ version: [] });
  (getBaileysModule as jest.Mock).mockResolvedValue({
    makeWASocket, useMultiFileAuthState, downloadMediaMessage, fetchLatestWaWebVersion,
    normalizeMessageContent: (content: unknown) => content,
    S_WHATSAPP_NET: "@s.whatsapp.net",
    getBinaryNodeChild: (node: { content?: { tag: string }[] }, name: string) => node.content?.find(child => child.tag === name),
    DisconnectReason: { timedOut: 408, loggedOut: 401, connectionReplaced: 440, forbidden: 403, multideviceMismatch: 411, restartRequired: 515 }
  });
  return { makeWASocket, useMultiFileAuthState, downloadMediaMessage, fetchLatestWaWebVersion };
};

const fakeConnection = (id: number) => {
  const connection = {
    id, status: "DISCONNECTED", qrcode: "", queues: [],
    update: async (changes: { status: string; qrcode: string }) => { Object.assign(connection, changes); }
  };
  (ShowWhatsAppService as jest.Mock).mockImplementation(async () => ({ ...connection }));
  jest.spyOn(Whatsapp, "findAll").mockResolvedValue([connection as unknown as Whatsapp]);
  return connection as unknown as Whatsapp;
};

const request = (id: number | string, accountId = 11) => ({ params: { whatsappId: String(id) }, user: { id: accountId } } as unknown as Request);
const response = () => {
  const res = { status: () => res, json: jest.fn() };
  return res as unknown as Response;
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Whatsapp, "findAll").mockResolvedValue([]);
  (forSocketAccounts as jest.Mock).mockResolvedValue(undefined);
});

const privateQr = async (id: number, accountId: number) => {
  const res = { set: () => res, json: (json: { qrcode: string }) => json };
  return WhatsAppSessionController.show(
    request(id, accountId), res as unknown as Response
  );
};

test("a replacement pairing cannot inherit a superseded connection's pending QR", async () => {
  const entered = deferred();
  const allowWrite = deferred();
  const oldSocket = fakeSocket();
  const newSocket = fakeSocket();
  const { makeWASocket } = mockTransport();
  makeWASocket.mockReturnValueOnce(oldSocket).mockReturnValueOnce(newSocket);
  const connection = {
    id: 87, status: "DISCONNECTED", qrcode: "", queues: [],
    update: async (changes: { status: string; qrcode: string }) => {
      if (changes.qrcode === "synthetic-first") {
        entered.resolve();
        await allowWrite.promise;
      }
      Object.assign(connection, changes);
    }
  };
  (ShowWhatsAppService as jest.Mock).mockImplementation(async () => ({ ...connection }));
  const firstEvents: unknown[] = [];
  const secondEvents: unknown[] = [];
  (forSocketAccounts as jest.Mock).mockImplementation(async deliver => {
    for (const [id, events] of [[11, firstEvents], [12, secondEvents]] as const) {
      await deliver({ emit: (name: string, payload: unknown) => {
        if (name === "whatsappPairing") events.push(payload);
      } }, { id, profile: "admin" });
    }
  });

  const record = connection as unknown as Whatsapp;
  try {
    await StartWhatsAppSession(record, 11);
    const pendingUpdate = oldSocket.qr("synthetic-first");
    await entered.promise;
    const replacement = StartWhatsAppSession(record, 12);
    await Promise.race([replacement, promisify(setImmediate)()]);
    allowWrite.resolve();
    await Promise.all([pendingUpdate, replacement]);

    expect(await privateQr(record.id, 12)).toEqual({ qrcode: "" });
    await expect(privateQr(record.id, 11)).rejects.toMatchObject({ statusCode: 404 });
    expect(firstEvents[firstEvents.length - 1]).toEqual({ id: record.id, qrcode: "", complete: true });
    expect(secondEvents).not.toContainEqual({ id: record.id, qrcode: "synthetic-first", complete: false });
    await newSocket.qr("synthetic-second");
    expect(await privateQr(record.id, 12)).toEqual({ qrcode: "synthetic-second" });
  } finally {
    allowWrite.resolve();
    await removeWbot(record.id);
  }
});

test("replacement waits for an active auth write and ignores later writes from the old transport", async () => {
  const record = fakeConnection(88);
  const first = fakeSocket();
  const auth = makeAuth();
  const pending = deferred();
  const entered = deferred();
  auth.saveCreds.mockImplementationOnce(async () => { entered.resolve(); await pending.promise; });
  const { makeWASocket, useMultiFileAuthState } = mockTransport(auth);
  makeWASocket.mockReturnValueOnce(first).mockReturnValueOnce(fakeSocket());
  try {
    await StartWhatsAppSession(record, 11);
    const oldKeys = makeWASocket.mock.calls[0][0].auth.keys;
    const writing = first.creds();
    await entered.promise;
    const replacing = StartWhatsAppSession(record, 12);
    await Promise.race([replacing, promisify(setImmediate)()]);
    expect(useMultiFileAuthState).toHaveBeenCalledTimes(1);
    pending.resolve();
    await Promise.all([writing, replacing]);
    await first.creds();
    await oldKeys.set({ session: { stale: Buffer.from("synthetic") } });
    expect(auth.saveCreds).toHaveBeenCalledTimes(1);
    expect(auth.state.keys.set).not.toHaveBeenCalled();
  } finally {
    pending.resolve();
    await removeWbot(record.id);
  }
});

test("a failed key write does not let replacement overtake a sibling write", async () => {
  const record = fakeConnection(93);
  const auth = makeAuth();
  const pending = deferred();
  const entered = deferred();
  auth.state.keys.set.mockImplementation(async ({ session }) => {
    await Promise.all(Object.keys(session).map(async id => {
      if (id === "failed") throw new Error("synthetic key write failure");
      entered.resolve();
      await pending.promise;
    }));
  });
  const { makeWASocket, useMultiFileAuthState } = mockTransport(auth);
  makeWASocket.mockReturnValueOnce(fakeSocket()).mockReturnValueOnce(fakeSocket());
  try {
    await StartWhatsAppSession(record, 11);
    const oldKeys = makeWASocket.mock.calls[0][0].auth.keys;
    const writing = oldKeys.set({ session: { failed: Buffer.alloc(1), pending: Buffer.alloc(1) } });
    const rejected = expect(writing).rejects.toThrow("synthetic key write failure");
    await entered.promise;
    await promisify(setImmediate)();
    const replacing = StartWhatsAppSession(record, 12);
    await Promise.race([replacing, promisify(setImmediate)()]);
    expect(useMultiFileAuthState).toHaveBeenCalledTimes(1);
    pending.resolve();
    await Promise.all([replacing, rejected]);
  } finally {
    pending.resolve();
    await removeWbot(record.id);
  }
});

test("unattended QR stops without exposing a QR and supports authenticated retry", async () => {
  const record = fakeConnection(94);
  const unattended = fakeSocket();
  const interactive = fakeSocket();
  const { makeWASocket } = mockTransport();
  makeWASocket.mockReturnValueOnce(unattended).mockReturnValueOnce(interactive);
  try {
    await StartWhatsAppSession(record);
    await unattended.qr("synthetic-unattended");
    expect(record.status).toBe("DISCONNECTED");
    expect(record.qrcode).toBe("");
    expect(() => getWbot(record.id)).toThrow("ERR_WAPP_NOT_INITIALIZED");
    await StartWhatsAppSession(record, 11);
    await interactive.qr("synthetic-interactive");
    expect(await privateQr(record.id, 11)).toEqual({ qrcode: "synthetic-interactive" });
  } finally {
    await removeWbot(record.id);
  }
});

test.each(["95x", "0", "9007199254740992"])("rejects connection ID %s before database lookup", async id => {
  fakeConnection(95);
  await expect(WhatsAppSessionController.remove(request(id), response())).rejects.toMatchObject({ statusCode: 404 });
  expect(ShowWhatsAppService).not.toHaveBeenCalled();
});

test("an expired unpaired QR can be cancelled locally and retried", async () => {
  const record = fakeConnection(89);
  const expired = fakeSocket();
  const fresh = fakeSocket();
  const { makeWASocket } = mockTransport();
  makeWASocket.mockReturnValueOnce(expired).mockReturnValueOnce(fresh);
  try {
    await StartWhatsAppSession(record, 11);
    await expired.qr("synthetic-expiring");
    await expired.close(408);
    expect(record.status).toBe("TIMEOUT");
    expect(record.qrcode).toBe("");
    await expect(privateQr(record.id, 11)).rejects.toMatchObject({ statusCode: 404 });
    await expired.qr("synthetic-late");
    expect(record.qrcode).toBe("");

    await WhatsAppSessionController.remove(request(record.id), response());
    expect(record.status).toBe("DISCONNECTED");
    await StartWhatsAppSession(record, 11);
    await fresh.qr("synthetic-retry");
    expect(await privateQr(record.id, 11)).toEqual({ qrcode: "synthetic-retry" });
    await WhatsAppSessionController.remove(request(record.id), response());
    expect(fresh.query).not.toHaveBeenCalled();
    expect(record.status).toBe("DISCONNECTED");
  } finally {
    await removeWbot(record.id);
  }
});

test("failed reconnect leaves a retryable status and no lingering pairing", async () => {
  jest.useFakeTimers();
  const record = fakeConnection(90);
  const first = fakeSocket();
  const { makeWASocket, useMultiFileAuthState } = mockTransport(makeAuth(true));
  makeWASocket.mockReturnValueOnce(first);
  useMultiFileAuthState.mockRejectedValueOnce(new Error("synthetic init failure"));
  try {
    await StartWhatsAppSession(record, 11);
    expect(record.status).toBe("DISCONNECTED");
    await StartWhatsAppSession(record, 11);
    (forSocketAccounts as jest.Mock).mockImplementation(async () => {
      if (record.status === "DISCONNECTED") {
        (forSocketAccounts as jest.Mock).mockResolvedValue(undefined);
        throw new Error("synthetic status publication failure");
      }
    });
    useMultiFileAuthState.mockRejectedValueOnce(new Error("synthetic reconnect failure"));
    await first.close(515);
    await first.close(515);
    expect(record.status).toBe("OPENING");
    expect(jest.getTimerCount()).toBe(1);
    await jest.runOnlyPendingTimersAsync();
    await expect(privateQr(record.id, 11)).rejects.toMatchObject({ statusCode: 404 });
    expect(useMultiFileAuthState).toHaveBeenCalledTimes(3);
  } finally {
    jest.useRealTimers();
    await removeWbot(record.id);
  }
});

test("reconnect installs a new transport and a manual replacement cancels a pending retry", async () => {
  jest.useFakeTimers();
  const record = fakeConnection(92);
  const first = fakeSocket();
  const reconnected = fakeSocket();
  const replacement = fakeSocket();
  const { makeWASocket } = mockTransport(makeAuth(true));
  makeWASocket.mockReturnValueOnce(first).mockReturnValueOnce(reconnected).mockReturnValueOnce(replacement);
  try {
    await StartWhatsAppSession(record, 11);
    await first.close(515);
    await jest.runOnlyPendingTimersAsync();
    expect(getWbot(record.id)).toBe(reconnected);
    await reconnected.open();
    await first.qr("obsolete-qr");
    expect(record.status).toBe("CONNECTED");
    await reconnected.close(515);
    await StartWhatsAppSession(record, 12);
    await jest.runOnlyPendingTimersAsync();
    expect(getWbot(record.id)).toBe(replacement);
    expect(makeWASocket).toHaveBeenCalledTimes(3);
    expect(await privateQr(record.id, 12)).toEqual({ qrcode: "" });
  } finally {
    jest.useRealTimers();
    await removeWbot(record.id);
  }
});

test.each(["manual replacement", "natural reconnect"])("%s waits for admitted message persistence", async transition => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "nextTick"] });
  const record = fakeConnection(104);
  const first = fakeSocket();
  const replacement = fakeSocket();
  const { makeWASocket } = mockTransport(makeAuth(true));
  makeWASocket.mockReturnValueOnce(first).mockReturnValueOnce(replacement);
  const persisting = deferred();
  const commit = deferred();
  const saved: string[] = [];
  (CreateOrUpdateContactService as jest.Mock).mockResolvedValue({ id: 1, profilePicUrl: "synthetic" });
  (FindOrCreateTicketService as jest.Mock).mockResolvedValue({ id: 1, update: async () => undefined });
  (CreateMessageService as jest.Mock).mockImplementation(async ({ messageData }) => {
    if (messageData.id === "admitted") {
      persisting.resolve();
      await commit.promise;
    }
    saved.push(messageData.id);
  });
  const count = jest.spyOn(Message, "count").mockResolvedValue(2);
  let transitioning: Promise<void> | undefined;
  try {
    await StartWhatsAppSession(record, 11);
    await first.open();
    const admitted = first.message("admitted");
    await persisting.promise;
    if (transition === "natural reconnect") {
      transitioning = first.close(515);
      await first.message("after-close");
    } else {
      transitioning = StartWhatsAppSession(record, 12);
    }
    await jest.runOnlyPendingTimersAsync();
    expect(() => getWbot(record.id)).toThrow("ERR_WAPP_NOT_INITIALIZED");
    await first.message("after-fence");
    expect(saved).toEqual([]);
    commit.resolve();
    await Promise.all([admitted, transitioning]);
    await jest.runOnlyPendingTimersAsync();
    expect(getWbot(record.id)).toBe(replacement);
    expect(saved).toEqual(["admitted"]);
  } finally {
    commit.resolve();
    await transitioning;
    await removeWbot(record.id);
    count.mockRestore();
    jest.useRealTimers();
  }
});

test("a configured legacy directory is available only to its explicit owner", async () => {
  const record = fakeConnection(96);
  (Whatsapp.findAll as jest.Mock).mockResolvedValue([record, { id: 97 }]);
  const dir = await fs.mkdtemp(join(tmpdir(), "lawet-synthetic-auth-"));
  const env = { ...process.env };
  const credentials = join(dir, "creds.json");
  await fs.writeFile(credentials, "synthetic unmapped state");
  const { makeWASocket, useMultiFileAuthState } = mockTransport();
  makeWASocket.mockReturnValue(fakeSocket());
  try {
    process.env.BAILEYS_AUTH_DIR = dir;
    delete process.env.BAILEYS_AUTH_CONNECTION_IDS;
    delete process.env.BAILEYS_AUTH_LEGACY_CONNECTION_ID;
    await StartWhatsAppSession(record, 11);
    expect(record.status).toBe("DISCONNECTED");
    expect(useMultiFileAuthState).not.toHaveBeenCalled();

    (Whatsapp.findAll as jest.Mock).mockResolvedValue([record]);
    process.env.BAILEYS_AUTH_LEGACY_CONNECTION_ID = "97";
    await StartWhatsAppSession(record, 11);
    expect(useMultiFileAuthState).not.toHaveBeenCalled();

    process.env.BAILEYS_AUTH_LEGACY_CONNECTION_ID = String(record.id);
    (Whatsapp.findAll as jest.Mock).mockResolvedValue([record, { id: 97 }]);
    await StartWhatsAppSession(record, 11);
    expect(useMultiFileAuthState).toHaveBeenCalledTimes(1);
    expect(useMultiFileAuthState).toHaveBeenCalledWith(dir);
    expect(await fs.readFile(credentials, "utf8")).toBe("synthetic unmapped state");
  } finally {
    await removeWbot(record.id);
    process.env = env;
    await fs.rm(dir, { force: true, recursive: true });
  }
});

test("failed connected-status publication still ends the pairing request", async () => {
  const record = fakeConnection(98);
  const socket = fakeSocket();
  mockTransport().makeWASocket.mockReturnValue(socket);
  try {
    await StartWhatsAppSession(record, 11);
    (ShowWhatsAppService as jest.Mock).mockRejectedValueOnce(new Error("synthetic publication failure"));
    await socket.open();
    expect(record.status).toBe("CONNECTED");
    await expect(privateQr(record.id, 11)).rejects.toMatchObject({ statusCode: 404 });
  } finally {
    await removeWbot(record.id);
  }
});

test("paired unlink succeeds only after its matching server result", async () => {
  const record = fakeConnection(101);
  const socket = fakeSocket();
  socket.authState = makeAuth(true).state;
  const reply = deferred();
  const sent = deferred();
  socket.query.mockImplementation(async () => {
    sent.resolve();
    await reply.promise;
    return { tag: "iq", attrs: { from: "s.whatsapp.net", type: "result", id: "synthetic-iq-1" } };
  });
  mockTransport(makeAuth(true)).makeWASocket.mockReturnValue(socket);
  await StartWhatsAppSession(record, 11);
  await socket.open();
  const res = response();
  const removing = WhatsAppSessionController.remove(request(record.id), res);
  try {
    await Promise.race([sent.promise, removing]);
    expect(socket.query).toHaveBeenCalledWith({
      tag: "iq", attrs: { to: "@s.whatsapp.net", type: "set", xmlns: "md", id: "synthetic-iq-1" },
      content: [{ tag: "remove-companion-device", attrs: { jid: "10001:17@s.whatsapp.net", reason: "user_initiated" } }]
    }, expect.any(Number));
    expect(res.json).not.toHaveBeenCalled();
    reply.resolve();
    await removing;
    expect(res.json).toHaveBeenCalledWith({ message: "Session disconnected." });
    expect(record.status).toBe("DISCONNECTED");
  } finally {
    reply.resolve();
    await removing.catch(() => undefined);
    await removeWbot(record.id);
  }
});

test.each([
  undefined,
  { tag: "iq", attrs: { from: "s.whatsapp.net", type: "result", id: "wrong-iq" } },
  { tag: "iq", attrs: { from: "10001@s.whatsapp.net", type: "result", id: "synthetic-iq-1" } },
  { tag: "iq", attrs: { from: "s.whatsapp.net", type: "result", id: "synthetic-iq-1" }, content: [{ tag: "error" }] }
])(
  "an absent or unrelated unlink response leaves only local teardown: %j", async reply => {
    const record = fakeConnection(102);
    const socket = fakeSocket();
    socket.query.mockResolvedValue(reply);
    socket.authState = makeAuth(true).state;
    mockTransport(makeAuth(true)).makeWASocket.mockReturnValue(socket);
    try {
      await StartWhatsAppSession(record, 11);
      await expect(WhatsAppSessionController.remove(request(record.id), response())).rejects.toMatchObject({
        statusCode: 502, message: "ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED"
      });
      expect(record.status).toBe("DISCONNECTED");
      expect(() => getWbot(record.id)).toThrow("ERR_WAPP_NOT_INITIALIZED");
    } finally {
      await removeWbot(record.id);
    }
  }
);

test.each(["pair-success", "open"] as const)("a timed-out transport after %s cannot report unlink success", async event => {
  const record = fakeConnection(103);
  const socket = fakeSocket();
  const auth = makeAuth();
  mockTransport(auth).makeWASocket.mockReturnValue(socket);
  try {
    await StartWhatsAppSession(record, 11);
    await socket.qr("synthetic-before-pairing");
    await (event === "pair-success" ? socket.paired() : socket.open());
    await socket.close(408);
    expect(record.status).toBe("TIMEOUT");
    await expect(WhatsAppSessionController.remove(request(record.id), response())).rejects.toMatchObject({
      statusCode: 502, message: "ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED"
    });
    expect(record.status).toBe("DISCONNECTED");
    expect(socket.query).not.toHaveBeenCalled();
  } finally {
    await removeWbot(record.id);
  }
});

test("a failed remote logout still stops the local transport and clears its pairing", async () => {
  const record = fakeConnection(99);
  const socket = fakeSocket();
  socket.authState = makeAuth(true).state;
  let lateClose: Promise<void> | undefined;
  socket.query.mockImplementation(async () => {
    lateClose = socket.close(515);
    throw new Error("synthetic logout failure");
  });
  mockTransport(makeAuth(true)).makeWASocket.mockReturnValue(socket);
  try {
    await StartWhatsAppSession(record, 11);
    await expect(WhatsAppSessionController.remove(request(record.id), response())).rejects.toMatchObject({
      statusCode: 502, message: "ERR_WHATSAPP_REMOTE_UNLINK_UNCONFIRMED"
    });
    await lateClose;
    expect(socket.end).toHaveBeenCalledTimes(1);
    expect(record.status).toBe("DISCONNECTED");
    expect(() => getWbot(record.id)).toThrow("ERR_WAPP_NOT_INITIALIZED");
    await expect(privateQr(record.id, 11)).rejects.toMatchObject({ statusCode: 404 });
  } finally {
    await removeWbot(record.id);
  }
});
test("New QR only removes explicitly mapped per-connection state", async () => {
  const record = fakeConnection(91);
  const dir = await fs.mkdtemp(join(tmpdir(), "lawet-synthetic-auth-"));
  const env = { ...process.env };
  const mapped = join(dir, "private", String(record.id));
  const legacy = join(dir, "legacy");
  await fs.mkdir(mapped, { recursive: true });
  await fs.mkdir(legacy);
  await fs.writeFile(join(mapped, "creds.json"), "synthetic mapped state");
  await fs.writeFile(join(legacy, "creds.json"), "synthetic unmapped state");
  const alias = join(dir, "mapped-alias");
  await fs.symlink(mapped, alias, "junction");
  const uploadDirectory = uploadConfig.directory;
  const { makeWASocket, useMultiFileAuthState } = mockTransport();
  makeWASocket.mockReturnValue(fakeSocket());
  try {
    process.env.BAILEYS_AUTH_DIR = legacy;
    process.env.BAILEYS_AUTH_ROOT = join(dir, "private");
    delete process.env.BAILEYS_AUTH_CONNECTION_IDS;
    await expect(WhatsAppSessionController.update(request(record.id), response())).rejects.toMatchObject({ statusCode: 409 });
    expect(useMultiFileAuthState).not.toHaveBeenCalled();

    process.env.BAILEYS_AUTH_CONNECTION_IDS = String(record.id);
    process.env.BAILEYS_AUTH_DIR = alias;
    await expect(WhatsAppSessionController.update(request(record.id), response())).rejects.toMatchObject({ statusCode: 409 });
    process.env.BAILEYS_AUTH_DIR = legacy;
    uploadConfig.directory = alias;
    await expect(WhatsAppSessionController.update(request(record.id), response())).rejects.toMatchObject({ statusCode: 409 });
    uploadConfig.directory = uploadDirectory;
    const retired = join(dir, ".baileys-90");
    await fs.symlink(mapped, retired, "junction");
    const cwd = jest.spyOn(process, "cwd").mockReturnValue(dir);
    try {
      await expect(WhatsAppSessionController.update(request(record.id), response())).rejects.toMatchObject({ statusCode: 409 });
    } finally {
      cwd.mockRestore();
      await fs.unlink(retired);
    }
    expect(await fs.readFile(join(mapped, "creds.json"), "utf8")).toBe("synthetic mapped state");
    expect(useMultiFileAuthState).not.toHaveBeenCalled();

    await StartWhatsAppSession(record, 11);
    const deletion = jest.spyOn(fs, "rm").mockRejectedValueOnce(new Error("synthetic delete failure"));
    try {
      await expect(WhatsAppSessionController.update(request(record.id), response())).rejects.toThrow("synthetic delete failure");
    } finally { deletion.mockRestore(); }
    expect(() => getWbot(record.id)).toThrow("ERR_WAPP_NOT_INITIALIZED");
    expect(record.status).toBe("DISCONNECTED");
    expect(await fs.readFile(join(mapped, "creds.json"), "utf8")).toBe("synthetic mapped state");

    await WhatsAppSessionController.update(request(record.id), response());
    expect(useMultiFileAuthState).toHaveBeenCalledWith(mapped);
    await expect(fs.stat(join(mapped, "creds.json"))).rejects.toMatchObject({ code: "ENOENT" });
    expect(await fs.readFile(join(legacy, "creds.json"), "utf8")).toBe("synthetic unmapped state");
  } finally {
    await removeWbot(record.id);
    uploadConfig.directory = uploadDirectory;
    process.env = env;
    await fs.rm(dir, { force: true, recursive: true });
  }
});

test("shutdown drains active and retiring sockets without waiting for a stalled startup lookup", async () => {
  const record = fakeConnection(100);
  const retiringRecord = fakeConnection(105);
  const startingRecord = fakeConnection(106);
  (ShowWhatsAppService as jest.Mock).mockImplementation(async id =>
    ({ ...[record, retiringRecord, startingRecord].find(connection => connection.id === id) }));
  const socket = fakeSocket();
  const retiringSocket = fakeSocket();
  const auth = makeAuth(true);
  const entered = deferred();
  const write = deferred();
  auth.saveCreds.mockImplementation(async () => {
    entered.resolve();
    await write.promise;
  });
  const persisting = deferred();
  const commit = deferred();
  const retiringPersisting = deferred();
  const retiringCommit = deferred();
  const saved: string[] = [];
  (CreateOrUpdateContactService as jest.Mock).mockResolvedValue({ id: 1, profilePicUrl: "synthetic" });
  (FindOrCreateTicketService as jest.Mock).mockResolvedValue({ id: 1, update: async () => undefined });
  (CreateMessageService as jest.Mock).mockImplementation(async ({ messageData }) => {
    if (messageData.id === "admitted") {
      persisting.resolve();
      await commit.promise;
    }
    if (messageData.id === "retiring") {
      retiringPersisting.resolve();
      await retiringCommit.promise;
    }
    saved.push(messageData.id);
  });
  const count = jest.spyOn(Message, "count").mockResolvedValue(1);
  const mediaEntered = deferred();
  const mediaResponse = deferred();
  const transport = mockTransport(auth);
  transport.makeWASocket.mockReturnValueOnce(socket).mockReturnValueOnce(retiringSocket).mockReturnValue(fakeSocket());
  const lookupEntered = deferred();
  const versionResponse = deferred();
  let lookupSignal: AbortSignal | undefined;
  transport.fetchLatestWaWebVersion
    .mockResolvedValueOnce({ version: [] })
    .mockResolvedValueOnce({ version: [] })
    .mockImplementationOnce(async options => {
      lookupSignal = options?.signal;
      lookupEntered.resolve();
      await versionResponse.promise;
      return { version: [] };
    });
  transport.downloadMediaMessage.mockImplementation(() => {
    mediaEntered.resolve();
    return mediaResponse.promise;
  });
  jest.useFakeTimers({ doNotFake: ["setImmediate", "nextTick"] });
  let stopping: Promise<void> | undefined;
  let retiring: Promise<void> | undefined;
  let starting: Promise<void> | undefined;
  try {
    await StartWhatsAppSession(record);
    await StartWhatsAppSession(retiringRecord);
    starting = StartWhatsAppSession(startingRecord);
    await lookupEntered.promise;
    await socket.message("greeting-pending");
    const retiringMessage = retiringSocket.message("retiring");
    await retiringPersisting.promise;
    retiring = removeWbot(retiringRecord.id);
    const message = socket.message("admitted");
    const media = socket.message("hung-media", { imageMessage: { mimetype: "image/jpeg" } });
    const writing = socket.creds();
    await Promise.all([entered.promise, persisting.promise, mediaEntered.promise]);
    const queued = expect(StartWhatsAppSession(record)).rejects.toMatchObject({ statusCode: 503 });
    let stopped = false;
    stopping = stopWhatsAppSessions().then(() => { stopped = true; });
    await queued;
    expect(socket.end).not.toHaveBeenCalled();
    const statusLookups = (ShowWhatsAppService as jest.Mock).mock.calls.length;
    await socket.message("after-stop");
    await jest.runOnlyPendingTimersAsync();
    // The cancelled startup may publish its disconnected status, but delayed intake may not run.
    expect((ShowWhatsAppService as jest.Mock).mock.calls.slice(statusLookups)).not.toContainEqual([record.id]);
    write.resolve();
    await writing;
    await promisify(setImmediate)();
    expect(stopped).toBe(false);
    commit.resolve();
    await Promise.all([message, media]);
    await promisify(setImmediate)();
    expect(lookupSignal?.aborted).toBe(true);
    expect(saved).toEqual(["greeting-pending", "hung-media", "admitted"]);
    expect(socket.end).toHaveBeenCalledTimes(1);
    expect(retiringSocket.end).not.toHaveBeenCalled();
    expect(stopped).toBe(false);
    retiringCommit.resolve();
    await Promise.all([retiring, retiringMessage]);
    await expect(Promise.race([stopping, promisify(setImmediate)().then(() => "still stopping")])).resolves.toBeUndefined();
    await starting;
    expect(retiringSocket.end).toHaveBeenCalledTimes(1);
    expect(saved).toEqual(["greeting-pending", "hung-media", "admitted", "retiring"]);
    expect(transport.makeWASocket).toHaveBeenCalledTimes(2);
    versionResponse.resolve();
    await promisify(setImmediate)();
    expect(transport.makeWASocket).toHaveBeenCalledTimes(2);
    expect(SaveFailedMediaRecovery).toHaveBeenCalledWith(expect.objectContaining({ key: expect.objectContaining({ id: "hung-media" }) }));
    expect(jest.getTimerCount()).toBe(0);
    expect(socket.query).not.toHaveBeenCalled();
    expect(socket.logout).not.toHaveBeenCalled();
    await socket.creds();
    expect(auth.saveCreds).toHaveBeenCalledTimes(1);
  } finally {
    write.resolve();
    commit.resolve();
    retiringCommit.resolve();
    versionResponse.resolve();
    mediaResponse.resolve();
    await Promise.all([starting, stopping, retiring]);
    await Promise.all([record, retiringRecord, startingRecord].map(connection => removeWbot(connection.id)));
    jest.useRealTimers();
    count.mockRestore();
  }
});
