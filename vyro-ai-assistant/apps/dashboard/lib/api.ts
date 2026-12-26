"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Calls the bot API through the dashboard proxy. `path` is the bot path without the "/api" prefix. */
export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/bot${path}`, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
      cache: "no-store",
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("network", 0);
  }
  if (res.status === 401) {
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError("Not signed in", 401);
  }
  if (!res.ok) {
    let message = "";
    try {
      message = ((await res.json()) as { error?: string }).error ?? "";
    } catch {
      // no JSON body
    }
    throw new ApiError(message || `Request failed (${res.status})`, res.status);
  }
  return (await res.json()) as T;
}

export interface FetchState<T> {
  data: T | undefined;
  error: ApiError | null;
  loading: boolean;
  /** Refetches without clearing the current data. */
  reload: () => Promise<void>;
  setData: (updater: T | ((current: T | undefined) => T | undefined)) => void;
}

/** Small data hook: fetches on mount and whenever the path changes. Pass null to skip. */
export function useFetch<T>(path: string | null): FetchState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(path !== null);
  const current = useRef<string | null>(path);
  current.current = path;

  const load = useCallback(
    async (showLoading: boolean) => {
      if (path === null) {
        setDataState(undefined);
        setLoading(false);
        return;
      }
      if (showLoading) setLoading(true);
      try {
        const result = await api<T>(path);
        if (current.current !== path) return;
        setDataState(result);
        setError(null);
      } catch (err) {
        if (current.current !== path) return;
        setError(err instanceof ApiError ? err : new ApiError(String(err), 0));
      } finally {
        if (current.current === path) setLoading(false);
      }
    },
    [path],
  );

  useEffect(() => {
    setDataState(undefined);
    void load(true);
  }, [load]);

  const reload = useCallback(() => load(false), [load]);
  const setData = useCallback((updater: T | ((c: T | undefined) => T | undefined)) => {
    setDataState((c) => (typeof updater === "function" ? (updater as (c: T | undefined) => T | undefined)(c) : updater));
  }, []);

  return { data, error, loading, reload, setData };
}
