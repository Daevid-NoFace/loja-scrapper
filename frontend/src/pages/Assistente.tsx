import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useAssistantChat, type Msg } from "../api/assistantChat";
import { useAssistantSettings } from "../api/hooks";
import { Button, Chip, Input, PageHeader, Panel } from "../components/ui";
import { useI18n } from "../lib/i18n";

export default function Assistente() {
  const { d } = useI18n();
  const { data: settings } = useAssistantSettings();
  const { messages, input, setInput, streaming, send, stop, clear } = useAssistantChat();
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const unconfigured = settings && !settings.configured;

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <PageHeader title={d.asTitle} hint={d.asHint} />
        {messages.length > 0 && (
          <Button variant="ghost" onClick={clear} disabled={streaming}>
            {d.asClear}
          </Button>
        )}
      </div>

      {unconfigured && (
        <Panel className="mb-5">
          <p className="px-5 py-4 text-body text-ink-2">
            {d.asUnconfigured}{" "}
            <Link to="/ajustes" className="font-600 text-brand hover:underline">
              {d.navAjustes}
            </Link>
            .
          </p>
        </Panel>
      )}

      <Panel className="mb-4">
        <div className="max-h-[58vh] min-h-[18rem] overflow-y-auto px-5 py-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="font-mono text-metric font-600 text-ink-4" aria-hidden>
                € ?
              </span>
              <p className="text-field text-ink-3">{d.asEmptyMain}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {d.asExamples.map((ex, i) => (
                  <Chip
                    key={ex}
                    onClick={() => send(ex)}
                    className="reveal"
                    style={{ ["--reveal-delay" as string]: `${i * 60}ms` }}
                  >
                    {ex}
                  </Chip>
                ))}
              </div>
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
          placeholder={d.asPlaceholder}
          disabled={streaming}
        />
        {streaming ? (
          <Button variant="danger" onClick={stop}>
            {d.asStop}
          </Button>
        ) : (
          <Button variant="primary" type="submit" disabled={!input.trim() || Boolean(unconfigured)}>
            {d.asSend}
          </Button>
        )}
      </form>
    </div>
  );
}

function Bubble({ m, streaming }: { m: Msg; streaming: boolean }) {
  const { d } = useI18n();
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
            {m.content ? d.asReasoning : d.asThinking}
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
      {thinking && <div className="text-body text-ink-3">{d.asThinkingBig}</div>}
      {m.error && <div className="mt-1 text-body text-up">{m.error}</div>}
      {m.truncated && <div className="mt-1 text-meta text-ink-4">{d.asTruncated}</div>}
    </div>
  );
}
