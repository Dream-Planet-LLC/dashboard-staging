"use client";

import { useEffect, useRef, useState } from "react";
import { catalogErrorMessage } from "@/lib/catalogApi";

export function useCatalogQuery<T>(key: string, loader: (signal: AbortSignal) => Promise<T>) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; loading: boolean; error: string }>({ key, loading: true, error: "" });
  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ key, data: previous.key === key ? previous.data : undefined, loading: true, error: "" }));
    loaderRef.current(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ key, data, loading: false, error: "" });
    }).catch(error => {
      if (!controller.signal.aborted) setState(previous => ({ key, data: previous.key === key ? previous.data : undefined, loading: false, error: catalogErrorMessage(error) }));
    });
    return () => controller.abort();
  }, [key, retry]);
  return { data: state.key === key ? state.data : undefined, loading: state.key !== key || state.loading, error: state.key === key ? state.error : "", reload: () => setRetry(value => value + 1) };
}

export function useCatalogSearch(value: string) {
  const [search, setSearch] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setSearch(value.trim()), 300); return () => clearTimeout(timer); }, [value]);
  return search;
}
