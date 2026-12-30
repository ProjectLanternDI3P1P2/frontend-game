import { PlayerHubClient, playerHubUrl } from "./playerHub";

export function useSessionRecapApi() {
  const config = useRuntimeConfig();
  return {
    async getSession(sessionId: string, signal: AbortSignal) {
      const hub = new PlayerHubClient(
        playerHubUrl(config.public.apiGatewayUrl),
        () => undefined,
      );
      const disconnect = () => {
        void hub.disconnect();
      };
      signal.addEventListener("abort", disconnect, { once: true });
      try {
        signal.throwIfAborted();
        return await hub.getSessionSnapshot(sessionId);
      } finally {
        signal.removeEventListener("abort", disconnect);
        await hub.disconnect();
      }
    },
  };
}
