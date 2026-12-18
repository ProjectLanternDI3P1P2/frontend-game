import { afterEach, expect, it, vi } from "vitest";
import { SignalRHubClient } from "../api/signalRHubClient";

class TestWebSocket extends EventTarget {
  static readonly OPEN = 1;
  readyState = 0;
  send = vi.fn();

  open(): void {
    this.readyState = TestWebSocket.OPEN;
    this.dispatchEvent(new Event("open"));
  }

  receive(data: string): void {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }

  close(): void {
    this.readyState = 3;
    this.dispatchEvent(new Event("close"));
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps an idle connection alive after handshake and clears the timer on close", async () => {
  vi.useFakeTimers();
  const socket = new TestWebSocket();
  const createSocket = vi.fn(function () {
    return socket;
  });
  vi.stubGlobal("WebSocket", Object.assign(createSocket, { OPEN: TestWebSocket.OPEN }));
  vi.stubGlobal("fetch", async () => Response.json({ connectionToken: "connection" }));

  const client = new SignalRHubClient(
    "https://api.lantern.test/hubs/dungeons",
    {},
    () => null,
  );
  const invocation = client.invoke("JoinDungeon");
  await vi.advanceTimersByTimeAsync(0);
  expect(createSocket).toHaveBeenCalledOnce();

  socket.open();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(socket.send).toHaveBeenCalledExactlyOnceWith(
    '{"protocol":"json","version":1}\u001e',
  );

  socket.receive("{}\u001e");
  await vi.advanceTimersByTimeAsync(0);
  socket.receive('{"type":3,"invocationId":"1","result":"joined"}\u001e');
  await expect(invocation).resolves.toBe("joined");
  socket.send.mockClear();

  await vi.advanceTimersByTimeAsync(30_000);
  expect(socket.send.mock.calls).toEqual([['{"type":6}\u001e'], ['{"type":6}\u001e']]);

  await client.disconnect();
  expect(vi.getTimerCount()).toBe(0);
});
