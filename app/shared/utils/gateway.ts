/**
 * ADR-FE-011 — Hand-written, typed HTTP client for the API Gateway.
 *
 * No TypeScript client is generated from OpenAPI. This module is the single
 * low-level transport helper; every feature builds its own typed functions on
 * top of it inside its own `api/` folder (ADR-FE-009).
 *
 * It is deliberately framework-agnostic so it can be unit tested with Vitest
 * without a browser journey (ADR-FE-012).
 */

type QueryValue = string | number | boolean | undefined;

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Error envelope documented by the Gateway. */
export interface GatewayErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

interface GatewayProblemDetails {
  title?: string;
  detail?: string;
  errors?: Record<string, string[]>;
}

export class GatewayError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly correlationId?: string;

  constructor(status: number, body: GatewayErrorBody, correlationId?: string) {
    super(body.message);
    this.name = "GatewayError";
    this.status = status;
    this.code = body.code;
    this.details = body.details;
    this.correlationId = correlationId;
  }

  /**
   * ADR-FE-008: after an uncertain or failed business action the client must
   * show an explicit state and re-read the authoritative result. A request that
   * may have been applied server-side is never silently assumed to have failed.
   */
  get isOutcomeUncertain(): boolean {
    return this.status === 0 || this.status === 408 || this.status >= 500;
  }
}

export interface GatewayRequest {
  path: string;
  method?: HttpMethod;
  /** A list repeats its key: `heroId=a&heroId=b`. */
  query?: Record<string, QueryValue | QueryValue[]>;
  body?: unknown;
  signal?: AbortSignal;
  cache?: RequestCache;
  /** Overrides the client-level token for a single call. */
  token?: string | null;
  /**
   * The page works without it: a 401 is thrown as is, without `onUnauthorized`, so that
   * it never ends the session.
   */
  optional?: boolean;
}

export interface GatewayClientOptions {
  baseUrl: string;
  apiVersion: string;
  /** Returns the current access token, or null when the user is anonymous. */
  getToken?: () => string | null;
  /** Injected for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
  /** Injected for tests; defaults to crypto.randomUUID. */
  correlationIdFactory?: () => string;
  /**
   * Refreshes the session after a 401. Returns true when the request can be
   * retried once; false means the application invalidated the session.
   */
  onUnauthorized?: (afterRefreshRetry: boolean) => boolean | Promise<boolean>;
}

export interface GatewayClient {
  request: <TResponse>(req: GatewayRequest) => Promise<TResponse>;
  get: <TResponse>(
    path: string,
    req?: Omit<GatewayRequest, "path" | "method" | "body">,
  ) => Promise<TResponse>;
  post: <TResponse>(
    path: string,
    body?: unknown,
    req?: Omit<GatewayRequest, "path" | "method" | "body">,
  ) => Promise<TResponse>;
  put: <TResponse>(
    path: string,
    body?: unknown,
    req?: Omit<GatewayRequest, "path" | "method" | "body">,
  ) => Promise<TResponse>;
  delete: <TResponse>(
    path: string,
    req?: Omit<GatewayRequest, "path" | "method" | "body">,
  ) => Promise<TResponse>;
}

function defaultCorrelationId(): string {
  const browserCrypto = globalThis.crypto;
  if (browserCrypto?.randomUUID) return browserCrypto.randomUUID();
  if (browserCrypto) {
    const bytes = browserCrypto.getRandomValues(new Uint32Array(4));
    return `cid-${Array.from(bytes, (byte) => byte.toString(16)).join("")}`;
  }
  return `cid-${Date.now()}`;
}

/** Strips the slashes at one end of a string (a loop: a regex would backtrack). */
function trimSlashes(value: string, end: "start" | "end"): string {
  let from = 0;
  let to = value.length;
  if (end === "start") while (from < to && value[from] === "/") from++;
  else while (to > from && value[to - 1] === "/") to--;
  return value.slice(from, to);
}

/** Builds `/api/v1/<path>` or `/api/<service>/v1/<path>` without undefined query parameters. */
export function buildGatewayUrl(
  baseUrl: string,
  apiVersion: string,
  path: string,
  query?: GatewayRequest["query"],
): string {
  const normalisedBase = trimSlashes(baseUrl, "end");
  const normalisedPath = trimSlashes(path, "start");
  const isRelativeBase = normalisedBase === "" || normalisedBase.startsWith("/");
  const [service, ...servicePath] = normalisedPath.split("/");
  const apiPath =
    service === "player" || service === "rewards" || service === "leaderboard"
      ? `/api/${service}/${apiVersion}/${servicePath.join("/")}`
      : `/api/${apiVersion}/${normalisedPath}`;
  const url = new URL(`${normalisedBase}${apiPath}`, "https://local-gateway.invalid");

  for (const [key, values] of Object.entries(query ?? {})) {
    for (const value of [values].flat()) {
      if (value !== undefined) url.searchParams.append(key, String(value));
    }
  }
  return isRelativeBase ? `${url.pathname}${url.search}` : url.toString();
}

export function createGatewayClient(options: GatewayClientOptions): GatewayClient {
  const doFetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const newCorrelationId = options.correlationIdFactory ?? defaultCorrelationId;

  async function request<TResponse>(
    req: GatewayRequest,
    afterRefreshRetry = false,
  ): Promise<TResponse> {
    const method = req.method ?? "GET";
    const correlationId = newCorrelationId();
    // An explicit `null` sends no token, even when the factory has one.
    const token = "token" in req ? req.token : (options.getToken?.() ?? null);

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Correlation-Id": correlationId,
    };
    if (req.body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await doFetch(
        buildGatewayUrl(options.baseUrl, options.apiVersion, req.path, req.query),
        {
          method,
          headers,
          signal: req.signal,
          ...(req.cache ? { cache: req.cache } : {}),
          body: req.body === undefined ? undefined : JSON.stringify(req.body),
        },
      );
    } catch (cause) {
      // Network-level failure: the outcome of a write is genuinely unknown.
      throw new GatewayError(
        0,
        {
          code: "NETWORK_UNAVAILABLE",
          message: "The API Gateway is unreachable.",
          details: String(cause),
        },
        correlationId,
      );
    }

    if (response.status === 204) return undefined as TResponse;

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      if (response.status === 401 && !req.optional) {
        const refreshed = await options.onUnauthorized?.(afterRefreshRetry);
        if (refreshed && !afterRefreshRetry) {
          return request<TResponse>(req, true);
        }
      }
      const body = toErrorBody(payload, response.status, method, req.path);
      throw new GatewayError(
        response.status,
        body,
        response.headers.get("X-Correlation-Id") ?? correlationId,
      );
    }

    return payload as TResponse;
  }

  return {
    request,
    get: (path, req) => request({ ...req, path, method: "GET" }),
    post: (path, body, req) => request({ ...req, path, method: "POST", body }),
    put: (path, body, req) => request({ ...req, path, method: "PUT", body }),
    delete: (path, req) => request({ ...req, path, method: "DELETE" }),
  };
}

function toErrorBody(
  payload: unknown,
  status: number,
  method: string,
  path: string,
): GatewayErrorBody {
  const fallback = `Request ${method} ${path} failed (${status}).`;
  if (isErrorBody(payload)) return payload;
  if (!isProblemDetails(payload))
    return { code: "UNEXPECTED_ERROR", message: fallback };
  return {
    code: status === 422 ? "VALIDATION_ERROR" : "REQUEST_REJECTED",
    // A field error says what to fix; ASP.NET's detail only says something is wrong.
    message:
      Object.values(payload.errors ?? {}).flat()[0] ??
      payload.detail ??
      payload.title ??
      fallback,
    details: payload,
  };
}

function isErrorBody(value: unknown): value is GatewayErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as GatewayErrorBody).code === "string" &&
    typeof (value as GatewayErrorBody).message === "string"
  );
}

function isProblemDetails(value: unknown): value is GatewayProblemDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    (typeof (value as GatewayProblemDetails).title === "string" ||
      typeof (value as GatewayProblemDetails).detail === "string")
  );
}
