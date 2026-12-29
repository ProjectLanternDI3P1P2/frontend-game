const recordSeparator = "\u001e";
const keepAliveIntervalMs = 15_000;

/**
 * ADR-FE-017: upper bound of a connection step or a command. Commands are never sent again,
 * so it is longer than an HTTP attempt: starting a run crosses several services.
 */
const HUB_TIMEOUT_MS = 30_000;

/** Waits before each attempt to open a lost connection again. */
const RECONNECT_DELAYS_MS = [0, 1000, 2000, 5000, 10000] as const;

export class SignalRHubError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SignalRHubError";
  }
}

type Completion = {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
};

interface HubMessage {
  type?: number;
  target?: string;
  arguments?: unknown[];
  invocationId?: string;
  result?: unknown;
  error?: string;
}

/**
 * WebSocket-only SignalR transport shared by gameplay feature adapters. A connection lost
 * while it was in use is opened again on its own, then `onReconnected` listeners run.
 */
export class SignalRHubClient {
  private socket: WebSocket | null = null;
  private connecting: Promise<void> | null = null;
  private nextInvocationId = 0;
  private readonly completions = new Map<string, Completion>();
  private closedOnPurpose = false;
  private generation = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly reconnectedListeners = new Set<() => void>();

  constructor(
    private readonly hubUrl: string,
    private readonly eventHandlers: Readonly<
      Record<string, (arguments_: readonly unknown[]) => void>
    > = {},
    private readonly getToken: () => string | null = () =>
      import.meta.client ? (useNuxtApp().$keycloak.value.token ?? null) : null,
  ) {}

  async invoke<TResult>(target: string, ...arguments_: unknown[]): Promise<TResult> {
    await this.connect();
    const invocationId = String(++this.nextInvocationId);
    this.send({ type: 1, invocationId, target, arguments: arguments_ });
    return new Promise<TResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.completions.delete(invocationId);
        // The command may still have been applied: the caller reads the state again.
        reject(
          new SignalRHubError("The server took too long to confirm. Please try again."),
        );
      }, HUB_TIMEOUT_MS);
      this.completions.set(invocationId, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value as TResult);
        },
        reject: (reason) => {
          clearTimeout(timer);
          reject(reason);
        },
      });
    });
  }

  /**
   * Runs each time a lost connection is open again. The hub forgot the groups of the old
   * connection: the listener joins them again. Returns the function that unsubscribes.
   */
  onReconnected(listener: () => void): () => void {
    this.reconnectedListeners.add(listener);
    return () => {
      this.reconnectedListeners.delete(listener);
    };
  }

  disconnect(): Promise<void> {
    this.closedOnPurpose = true;
    this.generation++;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    for (const completion of this.completions.values())
      completion.reject(new SignalRHubError("SignalR disconnected."));
    this.completions.clear();
    this.socket?.close();
    this.socket = null;
    this.connecting = null;
    return Promise.resolve();
  }

  private async connect(): Promise<void> {
    this.closedOnPurpose = false;
    if (this.connecting !== null) return this.connecting;
    if (this.socket?.readyState === WebSocket.OPEN) return;
    const generation = this.generation;
    this.connecting = this.openWebSocket(generation);
    try {
      await this.connecting;
    } finally {
      if (generation === this.generation) this.connecting = null;
    }
  }

  private async openWebSocket(generation: number): Promise<void> {
    const token = this.getToken();
    const response = await fetch(
      `${this.hubUrl.replace(/\/$/, "")}/negotiate?negotiateVersion=1`,
      {
        method: "POST",
        signal: AbortSignal.timeout(HUB_TIMEOUT_MS),
        headers: {
          "X-Correlation-Id": crypto.randomUUID(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (!response.ok)
      throw new SignalRHubError("Unable to negotiate the SignalR connection.");
    const { connectionToken } = (await response.json()) as { connectionToken?: string };
    if (generation !== this.generation)
      throw new SignalRHubError("SignalR disconnected.");
    if (!connectionToken)
      throw new SignalRHubError("The SignalR hub returned an invalid connection.");

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(toWebSocketUrl(this.hubUrl, connectionToken, token));
      let handshaken = false;
      let keepAlive: ReturnType<typeof setInterval> | undefined;
      const handshakeTimer = setTimeout(() => {
        reject(new SignalRHubError("The SignalR hub took too long to answer."));
        socket.close();
      }, HUB_TIMEOUT_MS);
      socket.addEventListener("open", () =>
        socket.send(`{"protocol":"json","version":1}${recordSeparator}`),
      );
      socket.addEventListener("message", (event) => {
        if (this.socket !== socket) return;
        for (const payload of String(event.data)
          .split(recordSeparator)
          .filter(Boolean)) {
          const message = JSON.parse(payload) as HubMessage;
          if (!handshaken) {
            if (message.error) {
              socket.close();
              reject(new SignalRHubError(message.error));
              return;
            }
            handshaken = true;
            clearTimeout(handshakeTimer);
            keepAlive = setInterval(() => {
              if (this.socket === socket && socket.readyState === WebSocket.OPEN) {
                socket.send(`{"type":6}${recordSeparator}`);
              }
            }, keepAliveIntervalMs);
            resolve();
          } else {
            this.dispatch(message);
          }
        }
      });
      socket.addEventListener("error", () =>
        reject(new SignalRHubError("SignalR connection failed.")),
      );
      socket.addEventListener("close", () => {
        clearInterval(keepAlive);
        clearTimeout(handshakeTimer);
        if (!handshaken) reject(new SignalRHubError("SignalR handshake interrupted."));
        if (this.socket !== socket) return;
        this.socket = null;
        for (const completion of this.completions.values())
          completion.reject(
            new SignalRHubError(
              "SignalR connection closed before the command completed.",
            ),
          );
        this.completions.clear();
        // A drop, not a goodbye: open it again so the events keep coming.
        if (handshaken && !this.closedOnPurpose) this.scheduleReconnect(0);
      });
      this.socket = socket;
    });
  }

  /** Opens the connection again after a drop, waiting longer after each failure. */
  private scheduleReconnect(attempt: number): void {
    if (
      this.closedOnPurpose ||
      this.reconnectTimer ||
      this.reconnectedListeners.size === 0
    )
      return;
    const delay =
      RECONNECT_DELAYS_MS[Math.min(attempt, RECONNECT_DELAYS_MS.length - 1)] ?? 0;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closedOnPurpose || this.reconnectedListeners.size === 0) return;
      this.connect().then(
        () => {
          for (const listener of this.reconnectedListeners) listener();
        },
        () => this.scheduleReconnect(attempt + 1),
      );
    }, delay);
  }

  private dispatch(message: HubMessage): void {
    if (message.type === 1 && message.target) {
      this.eventHandlers[message.target]?.(message.arguments ?? []);
    } else if (message.type === 3 && message.invocationId) {
      const completion = this.completions.get(message.invocationId);
      if (!completion) return;
      this.completions.delete(message.invocationId);
      if (message.error) completion.reject(new SignalRHubError(message.error));
      else completion.resolve(message.result);
    }
  }

  private send(message: Record<string, unknown>): void {
    if (this.socket?.readyState !== WebSocket.OPEN)
      throw new SignalRHubError("SignalR connection is not open.");
    this.socket.send(`${JSON.stringify(message)}${recordSeparator}`);
  }
}

export function signalRHubUrl(gatewayUrl: string, hubPath: string): string {
  const path = hubPath.startsWith("/") ? hubPath : `/${hubPath}`;
  return `${gatewayUrl.replace(/\/$/, "")}${path}`;
}

function toWebSocketUrl(
  hubUrl: string,
  connectionToken: string,
  accessToken: string | null,
): string {
  const url = new URL(hubUrl, window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("id", connectionToken);
  if (accessToken) url.searchParams.set("access_token", accessToken);
  return url.toString();
}
