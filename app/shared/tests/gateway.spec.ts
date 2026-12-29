/**
 * ADR-FE-011 — The hand-written Gateway client is the one piece of shared
 * transport code in this repository, so it earns real unit coverage.
 * ADR-FE-012 — It is framework-agnostic on purpose, which is what makes these
 * tests fast and browser-free.
 */
import { describe, expect, it, vi } from "vitest";
import { buildGatewayUrl, createGatewayClient, GatewayError } from "../utils/gateway";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("buildGatewayUrl", () => {
  it("builds a same-origin relative URL for the local proxy", () => {
    expect(buildGatewayUrl("/", "v1", "player/player-id/heroes")).toBe(
      "/api/player/v1/player-id/heroes",
    );
  });

  it("routes Rewards requests through the service prefix", () => {
    expect(buildGatewayUrl("/", "v1", "rewards/heroes/hero-id/inventory")).toBe(
      "/api/rewards/v1/heroes/hero-id/inventory",
    );
  });

  it("keeps proxy prefixes and encoded queries relative to the current origin", () => {
    expect(buildGatewayUrl("/proxy/", "v1", "public/search", { q: "a & b" })).toBe(
      "/proxy/api/v1/public/search?q=a+%26+b",
    );
  });

  it("builds a versioned route", () => {
    expect(buildGatewayUrl("http://gw.test", "v1", "public/universe")).toBe(
      "http://gw.test/api/v1/public/universe",
    );
  });

  it("tolerates stray slashes on both sides", () => {
    expect(buildGatewayUrl("http://gw.test///", "v1", "///public/status")).toBe(
      "http://gw.test/api/v1/public/status",
    );
  });

  it("appends query parameters", () => {
    expect(
      buildGatewayUrl("http://gw.test", "v1", "public/universe", { page: 2 }),
    ).toBe("http://gw.test/api/v1/public/universe?page=2");
  });

  it("repeats the key of a list, on a Leaderboard route", () => {
    expect(
      buildGatewayUrl("/", "v1", "leaderboard/heroes/progress", {
        heroId: ["a", undefined, "b"],
      }),
    ).toBe("/api/leaderboard/v1/heroes/progress?heroId=a&heroId=b");
  });

  it("never leaks an undefined parameter into the query string", () => {
    const url = buildGatewayUrl("http://gw.test", "v1", "x", {
      a: undefined,
      b: "kept",
    });
    expect(url).toBe("http://gw.test/api/v1/x?b=kept");
  });
});

describe("createGatewayClient", () => {
  it("sends a correlation id and no Authorization header when anonymous", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      correlationIdFactory: () => "cid-1",
    });

    await client.get("public/status");

    const [, init] = fetchImpl.mock.calls[0]!;
    expect(init.headers["X-Correlation-Id"]).toBe("cid-1");
    expect(init.headers.Authorization).toBeUndefined();
  });

  it("returns undefined for a 204 instead of trying to parse a body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.post("x")).resolves.toBeUndefined();
  });

  it("raises the documented error envelope", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ code: "NOT_FOUND", message: "No such season." }, 404),
      );
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.get("public/seasons/current")).rejects.toMatchObject({
      name: "GatewayError",
      status: 404,
      code: "NOT_FOUND",
      message: "No such season.",
    });
  });

  it("notifies the application when the access token is rejected", async () => {
    const onUnauthorized = vi.fn();
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: vi
        .fn()
        .mockResolvedValue(jsonResponse({}, 401)) as unknown as typeof fetch,
      onUnauthorized,
    });

    await expect(client.get("player/me/heroes")).rejects.toMatchObject({ status: 401 });

    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it("leaves the session alone on a 401 to an optional request", async () => {
    const onUnauthorized = vi.fn();
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: vi
        .fn()
        .mockResolvedValue(jsonResponse({}, 401)) as unknown as typeof fetch,
      onUnauthorized,
    });

    await expect(
      client.get("leaderboard/heroes/progress", { optional: true }),
    ).rejects.toMatchObject({ status: 401 });

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("retries once after a successful token refresh", async () => {
    let token = "expired-token";
    const onUnauthorized = vi.fn(async () => {
      token = "fresh-token";
      return true;
    });
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      getToken: () => token,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      onUnauthorized,
    });

    await expect(client.get("player/me/heroes")).resolves.toEqual({ ok: true });

    expect(onUnauthorized).toHaveBeenCalledWith(false);
    expect(fetchImpl.mock.calls[1]![1].headers.Authorization).toBe(
      "Bearer fresh-token",
    );
  });

  it("preserves field errors from an ASP.NET validation problem", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          title: "Validation error",
          detail: "One or more validation errors occurred.",
          errors: { name: ["Hero name is required."] },
        },
        422,
      ),
    );
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.post("player/id/heroes")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      message: "Hero name is required.",
      details: { errors: { name: ["Hero name is required."] } },
      status: 422,
    });
  });

  it("falls back to a usable error when the body is not the documented shape", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response("<html>502</html>", { status: 502 }));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(client.get("x")).rejects.toMatchObject({
      code: "UNEXPECTED_ERROR",
      status: 502,
    });
  });

  it("turns a network failure into an uncertain outcome, not a plain failure", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("failed to fetch"));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    // ADR-FE-008: the client must not assume a write did not happen.
    await expect(client.post("x")).rejects.toSatisfy(
      (error) => error instanceof GatewayError && error.isOutcomeUncertain,
    );
  });
});

describe("GatewayError.isOutcomeUncertain", () => {
  it.each([
    [0, true],
    [408, true],
    [500, true],
    [503, true],
    [400, false],
    [404, false],
    [409, false],
  ])("status %i -> %s", (status, expected) => {
    const error = new GatewayError(status, { code: "X", message: "x" });
    expect(error.isOutcomeUncertain).toBe(expected);
  });
});

describe("createGatewayClient — automatic retry (ADR-FE-017)", () => {
  const noWait = { sleep: () => Promise.resolve(), random: () => 1 };

  function clientWith(fetchImpl: ReturnType<typeof vi.fn>, retry: object = noWait) {
    return createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retry,
    });
  }

  it("retries a GET after a 503 and returns the later success", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ title: "down" }, 503))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    await expect(clientWith(fetchImpl).get("player/me/heroes")).resolves.toEqual({
      ok: true,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("gives up after three attempts and raises the last error", async () => {
    const fetchImpl = vi
      .fn()
      .mockImplementation(() => Promise.reject(new Error("down")));

    await expect(clientWith(fetchImpl).get("x")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_UNAVAILABLE",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("retries a network error", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    await expect(clientWith(fetchImpl).get("x")).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it.each([400, 403, 404, 409, 422])(
    "does not retry a %i: the answer would be the same",
    async (status) => {
      const fetchImpl = vi
        .fn()
        .mockResolvedValue(jsonResponse({ code: "NO", message: "no" }, status));

      await expect(clientWith(fetchImpl).get("x")).rejects.toMatchObject({ status });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it("never retries a command that is not marked idempotent", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ title: "down" }, 503));

    await expect(clientWith(fetchImpl).post("x", { a: 1 })).rejects.toMatchObject({
      status: 503,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries an idempotent command with the same body", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ title: "down" }, 502))
      .mockResolvedValueOnce(jsonResponse({ id: "hero" }));

    await expect(
      clientWith(fetchImpl).post("x", { idempotencyKey: "k" }, { idempotent: true }),
    ).resolves.toEqual({ id: "hero" });
    const bodies = fetchImpl.mock.calls.map(([, init]) => init.body);
    expect(bodies).toEqual(['{"idempotencyKey":"k"}', '{"idempotencyKey":"k"}']);
  });

  it("waits longer before each new attempt and reports it", async () => {
    const onRetry = vi.fn();
    const sleep = vi.fn().mockResolvedValue(undefined);
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ title: "down" }, 500));

    await expect(
      clientWith(fetchImpl, { sleep, random: () => 1, onRetry }).get("x"),
    ).rejects.toMatchObject({ status: 500 });

    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([250, 500]);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenLastCalledWith(
      expect.objectContaining({ attempt: 2, status: 500, delayMs: 500 }),
    );
  });

  it("does not retry when the caller cancels the request", async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn().mockImplementation(() => {
      controller.abort();
      return Promise.reject(new DOMException("aborted", "AbortError"));
    });

    await expect(
      clientWith(fetchImpl).get("x", { signal: controller.signal }),
    ).rejects.toBeInstanceOf(GatewayError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("turns a request that is too slow into a retriable timeout", async () => {
    const fetchImpl = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new DOMException("timeout", "TimeoutError")),
          );
        }),
    );

    await expect(
      clientWith(fetchImpl, { ...noWait, timeoutMs: 5 }).get("x"),
    ).rejects.toMatchObject({ status: 408, code: "REQUEST_TIMEOUT" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("never reports a body cut by a timeout as an empty success", async () => {
    const fetchImpl = vi.fn().mockImplementation((_url: string, init: RequestInit) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new DOMException("timeout", "TimeoutError")),
            );
          }),
      }),
    );

    await expect(
      clientWith(fetchImpl, { ...noWait, timeoutMs: 5 }).get("x"),
    ).rejects.toMatchObject({ status: 408, code: "REQUEST_TIMEOUT" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("sends once when the retry is turned off", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ title: "down" }, 503));
    const client = createGatewayClient({
      baseUrl: "http://gw.test",
      apiVersion: "v1",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retry: false,
    });

    await expect(client.get("x")).rejects.toMatchObject({ status: 503 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
