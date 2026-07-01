import { getLang } from "../lib/i18n";
import type { ChatMessage } from "../types";

// POST is required (the message history is the body), so EventSource — which is
// GET-only — can't be used. We read the streamed response body and parse the SSE
// frames the backend emits (event: token|tool|error|done).

export interface ToolEvent {
  name: string;
  args: string;
  summary: string;
}

export interface ChatHandlers {
  onToken: (text: string) => void;
  onReasoning: (text: string) => void;
  onTool: (t: ToolEvent) => void;
  onError: (message: string) => void;
  onDone: (d: { truncated: boolean }) => void;
}

export async function streamChat(
  messages: ChatMessage[],
  handlers: ChatHandlers,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/assistant/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages, lang: getLang() }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name !== "AbortError")
      handlers.onError((e as Error).message || "Falha de rede");
    return;
  }

  if (!res.ok || !res.body) {
    let detail = res.statusText;
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? detail;
    } catch {
      /* non-JSON error body */
    }
    handlers.onError(detail);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let i: number;
      while ((i = buffer.indexOf("\n\n")) !== -1) {
        handleFrame(buffer.slice(0, i), handlers);
        buffer = buffer.slice(i + 2);
      }
    }
  } catch (e) {
    if ((e as Error).name !== "AbortError")
      handlers.onError((e as Error).message || "Stream interrompido");
  }
}

function handleFrame(frame: string, h: ChatHandlers): void {
  let event = "message";
  let data = "";
  for (const line of frame.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data += line.slice(5).trim();
  }
  if (!data) return;

  let p: {
    text?: string;
    name?: string;
    args?: string;
    summary?: string;
    message?: string;
    truncated?: boolean;
  };
  try {
    p = JSON.parse(data);
  } catch {
    return;
  }

  switch (event) {
    case "token":
      h.onToken(p.text ?? "");
      break;
    case "reasoning":
      h.onReasoning(p.text ?? "");
      break;
    case "tool":
      h.onTool({ name: p.name ?? "", args: p.args ?? "", summary: p.summary ?? "" });
      break;
    case "error":
      h.onError(p.message ?? "Erro");
      break;
    case "done":
      h.onDone({ truncated: Boolean(p.truncated) });
      break;
  }
}
