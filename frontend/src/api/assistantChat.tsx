import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { streamChat, type ToolEvent } from "./chatStream";
import type { ChatMessage } from "../types";

export interface Msg {
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  tools?: ToolEvent[];
  error?: string;
  truncated?: boolean;
}

interface AssistantChatValue {
  messages: Msg[];
  input: string;
  setInput: (s: string) => void;
  streaming: boolean;
  send: (text: string) => void;
  stop: () => void;
  clear: () => void;
}

const AssistantChatContext = createContext<AssistantChatValue | null>(null);

const STORAGE_KEY = "assistant.chat.v1";

function loadMessages(): Msg[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Msg[]) : [];
  } catch {
    return [];
  }
}

export function AssistantChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Msg[]>(loadMessages);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Persist across reloads (state already survives tab switches because the
  // provider lives above the router and never unmounts).
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // storage full / unavailable — non-fatal, chat still works in-memory
    }
  }, [messages]);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || streaming) return;

    const history: ChatMessage[] = [
      ...messages.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: q },
    ];
    setMessages((prev) => [
      ...prev,
      { role: "user", content: q },
      { role: "assistant", content: "", tools: [] },
    ]);
    setInput("");
    setStreaming(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const patchLast = (fn: (m: Msg) => Msg) =>
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = fn(next[next.length - 1]);
        return next;
      });

    streamChat(
      history,
      {
        onToken: (t) => patchLast((m) => ({ ...m, content: m.content + t })),
        onReasoning: (t) => patchLast((m) => ({ ...m, reasoning: (m.reasoning ?? "") + t })),
        onTool: (t) => patchLast((m) => ({ ...m, tools: [...(m.tools ?? []), t] })),
        onError: (msg) => patchLast((m) => ({ ...m, error: msg })),
        onDone: (d) => patchLast((m) => ({ ...m, truncated: d.truncated })),
      },
      ctrl.signal,
    ).finally(() => {
      setStreaming(false);
      abortRef.current = null;
    });
  };

  const stop = () => abortRef.current?.abort();

  const clear = () => {
    abortRef.current?.abort();
    setMessages([]);
  };

  return (
    <AssistantChatContext.Provider
      value={{ messages, input, setInput, streaming, send, stop, clear }}
    >
      {children}
    </AssistantChatContext.Provider>
  );
}

export function useAssistantChat(): AssistantChatValue {
  const ctx = useContext(AssistantChatContext);
  if (!ctx) throw new Error("useAssistantChat must be used within AssistantChatProvider");
  return ctx;
}
