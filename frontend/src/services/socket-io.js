import { io } from "socket.io-client";
import { getBackendUrl } from "../config";

let socket;
const rooms = new Map();

function joinRoom(room) {
  if (room === "notification") socket.emit("joinNotification");
  else if (/^\d+$/.test(room)) socket.emit("joinChatBox", room);
  else socket.emit("joinTickets", room);
}

export default function openSocket() {
  if (!socket) {
    socket = io(getBackendUrl(), {
      autoConnect: false,
      transports: ["websocket", "polling"],
      tryAllTransports: true,
    });
    socket.on("connect", () => rooms.forEach((_, room) => joinRoom(room)));
  }
  return socket;
}

export function getSocketToken() {
  return socket?.auth?.token;
}

export function setSocketToken(token) {
  if (!token) {
    if (socket) {
      socket.disconnect();
      socket.auth = {};
    }
    return;
  }

  const connection = openSocket();
  if (connection.auth?.token !== token) {
    connection.auth = { token };
    connection.disconnect();
  }
  if (!connection.active) connection.connect();
}

export function subscribe(handlers, room) {
  const connection = openSocket();
  const listeners = Object.entries(handlers).map(([event, handler]) => {
    // A room broadcast reaches the tab once, even if it joined several target rooms.
    const listener = (data, targets) => {
      if (!targets || targets.includes(room)) handler(data);
    };
    connection.on(event, listener);
    return [event, listener];
  });

  if (room) {
    const count = rooms.get(room) || 0;
    rooms.set(room, count + 1);
    if (count === 0 && connection.connected) joinRoom(room);
  }

  return () => {
    listeners.forEach(([event, listener]) => connection.off(event, listener));
    if (!room) return;
    const count = rooms.get(room);
    if (count > 1) {
      rooms.set(room, count - 1);
    } else {
      rooms.delete(room);
      if (connection.connected) connection.emit("leaveRoom", room);
    }
  };
}