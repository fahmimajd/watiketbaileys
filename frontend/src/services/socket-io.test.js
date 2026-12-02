import { expect, it, vi } from "vitest";
import openSocket, { setSocketToken, subscribe } from "./socket-io";

it("keeps one idle socket and retains a room until its last listener leaves", () => {
  global.window = { ENV: { REACT_APP_BACKEND_URL: "http://127.0.0.1:1" } };
  global.localStorage = { getItem: () => null };
  const socket = openSocket();
  const sameTabSocket = openSocket();
  const release = [];

  try {
    expect(sameTabSocket).toBe(socket);
    expect(socket.active).toBe(false);

    // Drive the namespace callbacks without a network connection.
    const emit = vi.spyOn(socket, "emit").mockReturnValue(socket);
    socket.connected = true;
    const first = vi.fn();
    const second = vi.fn();
    const outside = vi.fn();
    release.push(subscribe({ ticket: first }, "1"));
    release.push(subscribe({ ticket: second }, "1"));
    release.push(subscribe({ ticket: outside }, "pending"));

    expect(emit.mock.calls).toEqual([["joinChatBox", "1"], ["joinTickets", "pending"]]);
    release.shift()();
    expect(emit).not.toHaveBeenCalledWith("leaveRoom", "1");

    socket.onevent({ data: ["ticket", { action: "delete", ticketId: 1 }, ["1"]] });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith({ action: "delete", ticketId: 1 });
    expect(outside).not.toHaveBeenCalled();

    emit.mockClear();
    socket.emitReserved("connect");
    expect(emit.mock.calls).toEqual([["joinChatBox", "1"], ["joinTickets", "pending"]]);
    release.shift()();
    expect(emit).toHaveBeenLastCalledWith("leaveRoom", "1");
  } finally {
    release.forEach(cleanup => cleanup());
    delete global.window;
    socket.connected = false;
    socket.disconnect();
    if (sameTabSocket !== socket) sameTabSocket.disconnect();
    if (setSocketToken) setSocketToken(null);
    vi.restoreAllMocks();
    delete global.localStorage;
  }
});
