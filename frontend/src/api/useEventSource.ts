import { useEffect, useState } from "react";

/** Subscribe to an SSE endpoint, parsing each named event's JSON payload. */
export function useEventSource<T>(url: string, eventName: string): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    const es = new EventSource(url);
    const onMsg = (e: MessageEvent) => {
      try {
        setData(JSON.parse(e.data) as T);
      } catch {
        /* ignore malformed frame */
      }
    };
    es.addEventListener(eventName, onMsg as EventListener);
    return () => {
      es.removeEventListener(eventName, onMsg as EventListener);
      es.close();
    };
  }, [url, eventName]);

  return data;
}
