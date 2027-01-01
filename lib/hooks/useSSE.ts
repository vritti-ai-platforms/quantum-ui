import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getConfig } from '../config';

export interface UseSSEOptions<EventMap extends Record<string, unknown> = Record<string, unknown>> {
  path: string;
  events: (keyof EventMap & string)[];
  enabled?: boolean;
  /**
   * Unset, the browser reconnects after a dropped connection and gives up when the server refuses one. `true` keeps trying
   * after that too, as while a server restarts; `false` never reconnects.
   */
  autoReconnect?: boolean;
  withCredentials?: boolean;
  onError?: (event: Event) => void;
  /** Called on every connection, so also on a later one after a drop. */
  onOpen?: () => void;
  /** Called for each event as it arrives. `eventType` and `data` hold only the last, and can miss one of two in a row. */
  onEvent?: <K extends keyof EventMap & string>(eventType: K, data: EventMap[K]) => void;
}

export interface UseSSEReturn<EventMap extends Record<string, unknown>> {
  eventType: keyof EventMap | null;
  data: EventMap[keyof EventMap] | null;
  eventTypes: { [K in keyof EventMap as Uppercase<K & string>]: K };
  isConnected: boolean;
  error: string | null;
  disconnect: () => void;
}

// How long to wait before connecting again after the server refused, longer each time
const RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000];

// Generic Server-Sent Events hook that returns the last event as `eventType` + `data`.
export function useSSE<EventMap extends Record<string, unknown> = Record<string, unknown>>(
  options: UseSSEOptions<EventMap>,
): UseSSEReturn<EventMap> {
  const { path, events: eventNames = [], enabled = true, withCredentials = true } = options;

  const eventSourceRef = useRef<EventSource | null>(null);
  const [eventType, setEventType] = useState<keyof EventMap | null>(null);
  const [data, setData] = useState<EventMap[keyof EventMap] | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Counts the connections made after a refusal; a new one starts when it changes
  const [retry, setRetry] = useState(0);
  const refusalsRef = useRef(0);

  // Store options in a ref for stable access inside event handlers
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // Stable serialized key for the events array
  const eventsKey = eventNames.join(',');

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setIsConnected(false);
    }
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `retry` is what starts a new connection after a refusal
  useEffect(() => {
    if (!enabled) {
      disconnect();
      setEventType(null);
      setData(null);
      return;
    }

    // Build full URL from quantum-ui config, letting the app attach whatever an axios request would carry
    // in a header — EventSource cannot set headers, so that context has to ride the query string.
    const config = getConfig();
    const baseUrl = `${config.axios.baseURL}${path}`;
    const sseUrl = config.sse.onRequest?.(baseUrl) ?? baseUrl;

    const eventSource = new EventSource(sseUrl, { withCredentials });
    eventSourceRef.current = eventSource;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    eventSource.onopen = () => {
      setIsConnected(true);
      setError(null);
      refusalsRef.current = 0;
      optionsRef.current.onOpen?.();
    };

    eventSource.onerror = (event) => {
      setIsConnected(false);

      // When autoReconnect is false, close on any error to prevent browser reconnect
      if (!optionsRef.current.autoReconnect && optionsRef.current.autoReconnect !== undefined) {
        eventSource.close();
        eventSourceRef.current = null;
        return;
      }

      if (eventSource.readyState === EventSource.CLOSED) {
        setError('Connection lost.');
        optionsRef.current.onError?.(event);
        if (optionsRef.current.autoReconnect) {
          const delay = RETRY_DELAYS_MS[Math.min(refusalsRef.current, RETRY_DELAYS_MS.length - 1)];
          refusalsRef.current += 1;
          retryTimer = setTimeout(() => setRetry((count) => count + 1), delay);
        }
      }
    };

    // Register one addEventListener per event name
    const handlers: { name: string; handler: EventListener }[] = [];
    const names = eventsKey.split(',').filter(Boolean);

    for (const name of names) {
      const handler = (event: Event) => {
        try {
          const parsed = JSON.parse((event as MessageEvent).data as string);
          setEventType(name as keyof EventMap);
          setData(parsed);
          optionsRef.current.onEvent?.(name, parsed);
        } catch (e) {
          console.error(`Failed to parse SSE event '${name}':`, e);
        }
      };

      eventSource.addEventListener(name, handler);
      handlers.push({ name, handler });
    }

    return () => {
      clearTimeout(retryTimer);
      for (const { name, handler } of handlers) {
        eventSource.removeEventListener(name, handler);
      }
      disconnect();
    };
  }, [enabled, path, eventsKey, withCredentials, disconnect, retry]);

  // Build UPPER_CASE enum from event names: { INITIATED: 'initiated', VERIFIED: 'verified', ... }
  type EventTypesMap = { [K in keyof EventMap as Uppercase<K & string>]: K };
  const eventTypes = useMemo(() => {
    const map = {} as EventTypesMap;
    for (const name of eventsKey.split(',').filter(Boolean)) {
      (map as Record<string, string>)[name.toUpperCase()] = name;
    }
    return map;
  }, [eventsKey]);

  return { eventType, data, eventTypes, isConnected, error, disconnect };
}
