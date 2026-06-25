import { useEffect, useRef, useState } from "react";
import { streamChat, type ToolEvent } from "../api/chatStream";
import { useAssistantSettings } from "../api/hooks";
import { Button, Input, PageHeader, Panel } from "../components/ui";
import type { ChatMessage } from "../types";

interface Msg {
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  tools?: ToolEvent[];
  error?: string;
  truncated?: boolean;
}

const EXAMPLES = [
  "Qual o azeite mais barato?",
  "Promoções de café esta semana",
  "Compara o preço do arroz entre lojas",
];

export default function Assistente() {
  const { data: settings } = useAssistantSettings();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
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

  const unconfigured = settings && !settings.configured;

  return (
    <div>
      <PageHeader
        title="Assistente IA"
        hint="Perguntas sobre preços; o modelo consulta o catálogo em tempo real."
      />

      {unconfigured && (
        <Panel className="mb-5">
          <p className="px-5 py-4 text-body text-ink-2">
            Nenhum modelo configurado. Define o fornecedor e a chave em{" "}
            <span className="font-600 text-ink">Ajustes</span>.
          </p>
        </Panel>
      )}

      <Panel className="mb-4">
        <div className="max-h-[58vh] min-h-[18rem] overflow-y-auto px-5 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-start gap-2 py-8">
              <p className="text-body text-ink-3">Experimenta:</p>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  onClick={() => send(ex)}
                  className="text-left text-field text-brand hover:underline"
                >
                  {ex}
                </button>
              ))}
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {messages.map((m, i) => (
                <li key={i} className={m.role === "user" ? "flex justify-end" : ""}>
                  <Bubble m={m} streaming={streaming && i === messages.length - 1} />
                </li>
              ))}
            </ul>
          )}
          <div ref={endRef} />
        </div>
      </Panel>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-center gap-3"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pergunta sobre preços, promoções, comparações…"
          disabled={streaming}
        />
        {streaming ? (
          <Button variant="danger" onClick={() => abortRef.current?.abort()}>
            Parar
          </Button>
        ) : (
          <Button variant="primary" type="submit" disabled={!input.trim() || Boolean(unconfigured)}>
            Enviar
          </Button>
        )}
      </form>
    </div>
  );
}

function Bubble({ m, streaming }: { m: Msg; streaming: boolean }) {
  if (m.role === "user")
    return (
      <div className="max-w-[80%] rounded-[var(--radius-card)] border border-line-2 bg-panel-2 px-4 py-2.5 text-field text-ink">
        {m.content}
      </div>
    );

  const showReasoning = m.reasoning && (streaming || !m.content);
  const thinking =
    streaming && !m.content && !m.reasoning && (m.tools?.length ?? 0) === 0;
  return (
    <div className="max-w-[88%]">
      {showReasoning && (
        <details className="mb-2" open={!m.content}>
          <summary className="cursor-pointer select-none text-meta text-ink-4">
            {m.content ? "raciocínio" : "a pensar…"}
          </summary>
          <div className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap border-l-2 border-line-2 pl-3 text-meta italic text-ink-4">
            {m.reasoning}
          </div>
        </details>
      )}
      {m.tools && m.tools.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {m.tools.map((t, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 rounded-full border border-line-2 bg-inset px-2.5 py-1 text-meta text-ink-3"
            >
              <span className="font-mono text-ink-2">{t.name}</span>
              <span className="text-ink-4">·</span>
              <span>{t.summary}</span>
            </span>
          ))}
        </div>
      )}
      {m.content && (
        <div className="whitespace-pre-wrap text-field leading-relaxed text-ink">
          {m.content}
          {streaming && <span className="ml-0.5 animate-pulse text-ink-3">▍</span>}
        </div>
      )}
      {thinking && <div className="text-body text-ink-3">A pensar…</div>}
      {m.error && <div className="mt-1 text-body text-up">{m.error}</div>}
      {m.truncated && (
        <div className="mt-1 text-meta text-ink-4">(resposta truncada — limite de tokens)</div>
      )}
    </div>
  );
}
