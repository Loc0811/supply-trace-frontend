import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs';
import { getAccessToken, getSessionVersion } from '@core/api/tokens';

export type StompHandler<T = unknown> = (payload: T, raw: IMessage) => void;

interface ManagedSubscription {
  destination: string;
  handlers: Set<StompHandler>;
  stompSub: StompSubscription | null;
}

function resolveWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL?.trim();
  if (configured) return configured;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

/**
 * Shared STOMP over native WebSocket manager for /ws.
 * - Sends Authorization: Bearer <accessToken> on CONNECT and every reconnect.
 * - Automatically re-subscribes active topics after reconnect and triggers REST resync callbacks.
 */
class RealtimeStompManager {
  private client: Client | null = null;
  private subscriptions = new Map<string, ManagedSubscription>();
  private reconnectListeners = new Set<() => void>();
  private connectionListeners = new Set<(connected: boolean) => void>();
  private hasConnectedOnce = false;

  connect(): void {
    const token = getAccessToken();
    if (!token) return;

    if (this.client?.active) return;
    const session = getSessionVersion();

    const client = new Client({
      brokerURL: resolveWsUrl(),
      reconnectDelay: 3_000,
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      beforeConnect: () => {
        const latestToken = getAccessToken();
        if (!latestToken || session !== getSessionVersion() || this.client !== client) {
          void client.deactivate();
          return;
        }
        client.connectHeaders = {
          Authorization: `Bearer ${latestToken}`,
        };
      },
      onConnect: () => {
        if (this.client !== client || session !== getSessionVersion()) return;
        this.resubscribeAll();
        this.connectionListeners.forEach((cb) => cb(true));
        if (this.hasConnectedOnce) {
          this.reconnectListeners.forEach((cb) => cb());
        }
        this.hasConnectedOnce = true;
      },
      onWebSocketClose: () => {
        if (this.client !== client) return;
        this.connectionListeners.forEach((cb) => cb(false));
        this.subscriptions.forEach((entry) => {
          entry.stompSub = null;
        });
      },
      onStompError: () => {
        // Server closes/denies unauthorized STOMP sessions; reconnect refreshes token header.
      },
    });

    this.client = client;
    client.activate();
  }

  disconnect(): void {
    const target = this.client;
    this.client = null;
    this.connectionListeners.forEach((cb) => cb(false));
    this.hasConnectedOnce = false;
    this.subscriptions.forEach((entry) => {
      entry.stompSub = null;
    });
    this.subscriptions.clear();
    this.reconnectListeners.clear();
    this.connectionListeners.clear();
    if (target) void target.deactivate();
  }

  subscribe<T = unknown>(destination: string, handler: StompHandler<T>): () => void {
    // Share one broker subscription per destination across local consumers.
    let entry = this.subscriptions.get(destination);
    if (!entry) {
      entry = { destination, handlers: new Set(), stompSub: null };
      this.subscriptions.set(destination, entry);
    }
    const listener: StompHandler = (payload, raw) => handler(payload as T, raw);
    entry.handlers.add(listener);
    if (!entry.stompSub) this.attach(entry);

    return () => {
      if (!entry.handlers.delete(listener) || entry.handlers.size) return;
      if (this.subscriptions.get(destination) !== entry) return;
      this.subscriptions.delete(destination);
      entry.stompSub?.unsubscribe();
    };
  }

  onReconnect(callback: () => void): () => void {
    this.reconnectListeners.add(callback);
    return () => {
      this.reconnectListeners.delete(callback);
    };
  }

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    this.connectionListeners.add(callback);
    callback(this.client?.connected ?? false);
    return () => { this.connectionListeners.delete(callback); };
  }

  private resubscribeAll(): void {
    this.subscriptions.forEach((entry) => {
      this.attach(entry);
    });
  }

  private attach(entry: ManagedSubscription): void {
    if (!this.client?.connected || entry.stompSub || this.subscriptions.get(entry.destination) !== entry) return;
    const client = this.client, session = getSessionVersion();
    entry.stompSub = client.subscribe(entry.destination, (message) => {
      if (this.client !== client || session !== getSessionVersion()) return;
      let payload: unknown;
      try {
        payload = message.body ? JSON.parse(message.body) : null;
      } catch {
        payload = message.body;
      }
      for (const handler of entry.handlers) {
        try {
          handler(payload, message);
        } catch (error) {
          reportError(error);
        }
      }
    });
  }
}

export const stompManager = new RealtimeStompManager();
