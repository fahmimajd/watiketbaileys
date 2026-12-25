import { Server as SocketIO } from "socket.io";
import type { Socket } from "socket.io";
import { Server } from "http";
import { accessIdentity, assertLiveAccess } from "../services/AuthServices/BrowserSessions";
import AppError from "../errors/AppError";
import { logger } from "../utils/logger";
import { acceptsFrontendOrigin, frontendOrigin } from "../config/auth";
import Ticket from "../models/Ticket";
import Message from "../models/Message";
import { publicMessage } from "../services/MessageServices/MessageReactionView";
import ShowTicketService from "../services/TicketServices/ShowTicketService";
import { canReadTicket, loadTicketActor, TicketActor, TicketScope } from "../services/TicketServices/TicketAccess";

let io: SocketIO;
const authenticating = new Set<Socket>();

export const disconnectBrowserSockets = (ids: string[]): void => {
  if (!ids.length) return;
  const sessions = new Set(ids);
  const revoke = (socket: Socket) => {
    if (!sessions.has(socket.data.sid)) return;
    socket.data.revoked = true;
    if (socket.connected) {
      socket.emit("sessionEnd", "revoked");
      socket.disconnect();
    }
  };
  authenticating.forEach(revoke);
  io?.sockets.sockets.forEach(revoke);
};

export const initIO = (httpServer: Server): SocketIO => {
  io = new SocketIO(httpServer, {
    allowRequest: (request, callback) => {
      callback(null, acceptsFrontendOrigin(request.headers.origin));
    },
    cors: {
      origin: frontendOrigin || false
    }
  });

  io.use(async (socket, next) => {
    const { token } = socket.handshake.auth;
    try {
      const claims = accessIdentity(token);
      socket.data.userId = claims.id;
      socket.data.sid = claims.sid;
      socket.data.expiresAt = claims.exp * 1000;
      authenticating.add(socket);
      await assertLiveAccess(claims);
      if (socket.data.revoked) throw new AppError("ERR_SESSION_EXPIRED", 401);
      socket.conn.once("close", () => authenticating.delete(socket));
      next();
    } catch (err) {
      authenticating.delete(socket);
      next(new Error(!socket.data.sid || !(err instanceof AppError) ? "ERR_SOCKET_TOKEN" :
        err.statusCode === 403 ? "ERR_SOCKET_EXPIRED" : "ERR_SOCKET_REVOKED"));
    }
  });

  io.on("connection", socket => {
    authenticating.delete(socket);
    if (socket.data.revoked || socket.data.expiresAt <= Date.now()) {
      socket.emit("sessionEnd", socket.data.revoked ? "revoked" : "expired");
      return socket.disconnect();
    }
    logger.info("Client Connected");
    const expires = setTimeout(() => {
      socket.emit("sessionEnd", "expired");
      socket.disconnect();
    }, socket.data.expiresAt - Date.now());
    const subscriptions = new Map<string, symbol>();
    socket.on("joinChatBox", async (ticketId: string) => {
      if (typeof ticketId !== "string" || !/^[1-9]\d*$/.test(ticketId) || subscriptions.has(ticketId)) return;
      const request = Symbol();
      subscriptions.set(ticketId, request);
      try {
        const actor = await loadTicketActor(socket.data.userId);
        const ticket = await Ticket.findByPk(ticketId, { attributes: ["status", "userId", "queueId"] });
        if (subscriptions.get(ticketId) !== request || !socket.connected) return;
        if (ticket && canReadTicket(actor, ticket)) await socket.join(ticketId);
        else subscriptions.delete(ticketId);
      } catch (err) {
        if (subscriptions.get(ticketId) === request) subscriptions.delete(ticketId);
        logger.error({ err }, "Ticket subscription could not be authorized");
      }
    });

    socket.on("joinNotification", () => socket.join("notification"));
    socket.on("joinTickets", (status: string) => {
      if (["open", "pending", "closed"].includes(status)) socket.join(status);
    });
    socket.on("leaveRoom", (room: string) => {
      if (typeof room !== "string" || room === socket.id) return;
      subscriptions.delete(room);
      socket.leave(room);
    });

    socket.on("disconnect", () => {
      clearTimeout(expires);
      logger.info("Client disconnected");
    });

    return socket;
  });
  return io;
};

export const getIO = (): SocketIO => {
  if (!io) {
    throw new AppError("Socket IO not initialized");
  }
  return io;
};

export async function forSocketAccounts(
  deliver: (socket: Socket, actor: TicketActor) => void | Promise<void>
): Promise<void> {
  const actors = new Map<number, Promise<TicketActor>>();
  await Promise.all([...getIO().sockets.sockets.values()].map(async socket => {
    const id: number = socket.data.userId;
    try {
      let actor = actors.get(id);
      if (!actor) {
        actor = loadTicketActor(id);
        actors.set(id, actor);
      }
      const current = await actor;
      if (socket.connected) await deliver(socket, current);
    } catch (err) {
      logger.error({ err }, "Socket recipient could not be authorized");
    }
  }));
}

export const publishAdminEvent = (event: string, data: unknown): Promise<void> => forSocketAccounts((socket, actor) => {
  if (actor.profile === "admin") socket.emit(event, data);
});

export async function publishTicketEvent(
  ticketId: number,
  event: "ticket" | "appMessage",
  data: { action: string; ticket?: Ticket; [key: string]: unknown },
  rooms: string[],
  previous?: TicketScope
): Promise<void> {
  const namespace = getIO().of("/");
  const audiences = new Set(rooms);
  const chat = String(ticketId);
  if (previous) {
    audiences.add(previous.status);
    audiences.add("notification");
    audiences.add(chat);
  }
  const recipients = new Set<string>();
  for (const room of audiences) namespace.adapter.rooms.get(room)?.forEach(id => recipients.add(id));
  if (!recipients.size) return;

  try {
    const actors = new Map<number, Promise<TicketActor | null>>();
    const recipientsWithActors = await Promise.all([...recipients].map(async id => {
      const socket = namespace.sockets.get(id);
      if (!socket) return;
      const userId: number = socket.data.userId;
      let pending = actors.get(userId);
      if (!pending) {
        pending = loadTicketActor(userId).catch(err => {
          logger.error({ err }, "Ticket recipient could not be authorized");
          return null;
        });
        actors.set(userId, pending);
      }
      return { socket, actor: await pending };
    }));
    const created = event === "appMessage" && data.action === "create";
    const current = created || data.ticket
      ? await ShowTicketService(ticketId).catch(err => {
        if (err instanceof AppError && err.statusCode === 404) return null;
        throw err;
      })
      : await Ticket.findByPk(ticketId, { attributes: ["status", "userId", "queueId", "unreadMessages"] });
    if (data.action === "updateUnread" && current?.unreadMessages) return;
    const payload = current && (created || data.ticket) ? { ...data, ticket: current, ...(created && { contact: current.contact }) } : data;
    const snapshot = data.ticket;
    const stale = snapshot && (!current || snapshot.status !== current.status || snapshot.userId !== current.userId ||
      snapshot.queueId !== current.queueId);
    for (const recipient of recipientsWithActors) {
      if (!recipient?.actor || !recipient.socket.connected) continue;
      const { socket, actor } = recipient;
      const visible = !!current && canReadTicket(actor, current);
      if (previous && canReadTicket(actor, previous)) {
        const removalRooms = !visible ? [previous.status, "notification", chat] :
          current?.status !== previous.status ? [previous.status] : [];
        const targets = removalRooms.filter(room => socket.rooms.has(room));
        if (targets.length) socket.emit("ticket", { action: data.action === "delete" ? "delete" : "remove", ticketId }, targets);
      }
      if (visible && !stale && current) {
        const targets = rooms.filter(room => socket.rooms.has(room) &&
          (room === current.status || room === chat || (room === "notification" && current.status !== "closed")));
        if (targets.length) socket.emit(event, payload, targets);
        if (current.status === "closed" && event === "ticket" && data.action === "update" && socket.rooms.has("notification")) {
          const queue = current.queue && { id: current.queue.id, name: current.queue.name, color: current.queue.color };
          socket.emit("ticket", {
            action: "archive", ticketId, queueId: current.queueId, queue, unreadMessages: current.unreadMessages
          }, ["notification"]);
        }
      }
    }
  } catch (err) {
    logger.error({ err, ticketId, event }, "Ticket event could not be authorized");
  }
}

export const publishTicketUpdate = (ticket: Ticket, previous?: TicketScope): Promise<void> =>
  publishTicketEvent(ticket.id, "ticket", { action: "update", ticket }, [ticket.status, "notification", String(ticket.id)], previous);

export const publishMessageEvent = async (message: Message, action: "create" | "update"): Promise<void> => {
  const { ticket: _ticket, ...scoped } = publicMessage(message);
  const quotedMsg = message.quotedMsg && message.quotedMsg.ticketId !== message.ticketId ? null : scoped.quotedMsg;
  const rooms = [String(message.ticketId)];
  if (action === "create") rooms.push("open", "pending", "closed", "notification");
  await publishTicketEvent(message.ticketId, "appMessage", { action, message: { ...scoped, quotedMsg } }, rooms);
};
