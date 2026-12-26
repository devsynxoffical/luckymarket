"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import type { AdminSocketEvents } from "@vyro/core/browser";

type Handler<K extends keyof AdminSocketEvents> = (payload: AdminSocketEvents[K]) => void;

interface SocketContextValue {
  connected: boolean;
  subscribe: <K extends keyof AdminSocketEvents>(event: K, handler: Handler<K>) => () => void;
}

const SocketContext = createContext<SocketContextValue>({ connected: false, subscribe: () => () => undefined });

const EVENTS: (keyof AdminSocketEvents)[] = ["message:new", "conversation:updated", "handover:new", "whatsapp:status"];

/** One socket.io connection to the bot "/admin" namespace, shared by the whole dashboard. */
export function SocketProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const handlers = useRef(new Map<string, Set<(payload: unknown) => void>>());

  useEffect(() => {
    let socket: Socket | undefined;
    let cancelled = false;

    const fetchToken = async () => {
      const res = await fetch("/api/ws-token", { cache: "no-store" });
      if (!res.ok) throw new Error("ws-token");
      return (await res.json()) as { token: string; url: string };
    };

    (async () => {
      try {
        const { token, url } = await fetchToken();
        if (cancelled) return;
        socket = io(`${url.replace(/\/$/, "")}/admin`, {
          auth: { token },
          transports: ["websocket", "polling"],
          reconnectionDelayMax: 10_000,
        });
        socket.on("connect", () => setConnected(true));
        socket.on("disconnect", () => setConnected(false));
        socket.on("connect_error", async () => {
          setConnected(false);
          // The token lives for one hour. Refresh it before the next attempt.
          try {
            const fresh = await fetchToken();
            if (socket) socket.auth = { token: fresh.token };
          } catch {
            // keep retrying with the old token
          }
        });
        for (const event of EVENTS) {
          socket.on(event, (payload: unknown) => {
            handlers.current.get(event)?.forEach((h) => h(payload));
          });
        }
      } catch {
        setConnected(false);
      }
    })();

    return () => {
      cancelled = true;
      socket?.close();
    };
  }, []);

  const value = useMemo<SocketContextValue>(
    () => ({
      connected,
      subscribe: (event, handler) => {
        const set = handlers.current.get(event) ?? new Set();
        handlers.current.set(event, set);
        set.add(handler as (payload: unknown) => void);
        return () => set.delete(handler as (payload: unknown) => void);
      },
    }),
    [connected],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}

/** Subscribes to one realtime event for the lifetime of the component. */
export function useSocketEvent<K extends keyof AdminSocketEvents>(event: K, handler: Handler<K>) {
  const { subscribe } = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => subscribe(event, (payload) => ref.current(payload)), [event, subscribe]);
}
