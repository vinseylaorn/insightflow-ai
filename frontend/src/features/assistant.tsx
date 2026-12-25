import { Select } from "@/components/ui/dropdown";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Markdown from "react-markdown";
import {
  Sparkles,
  Copy,
  RotateCw,
  ArrowUp,
  History,
  Plus,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Trash2,
  LoaderCircle,
  Languages,
  X,
} from "lucide-react";
import { api, request } from "@/lib/api";
import { useText } from "@/stores/ui";
import type { Business, Filters } from "@/types/data";
import { ChartResult } from "./chart-result";

type Turn = {
  id: string;
  question: string;
  filters: Filters;
  answer: {
    provider: string;
    text: string;
    start: string;
    end: string;
    chart: unknown;
    language: string;
  };
};
export function Assistant({
  b,
  filters,
  provider,
  full,
  expand,
}: {
  b: Business;
  filters: Filters;
  provider: string;
  full: boolean;
  expand: (value: boolean) => void;
}) {
  const t = useText();
  const [open, show] = useState(false),
    [history, list] = useState(false),
    [question, edit] = useState(""),
    [pending, setPending] = useState(""),
    [delta, append] = useState(""),
    [language, reply] = useState("auto"),
    [thread, select] = useState(""),
    [turns, setTurns] = useState<Turn[]>([]),
    [error, fail] = useState(""),
    [copied, copy] = useState("");
  const messages = useRef<HTMLDivElement>(null);
  const threads = useQuery({
    queryKey: ["threads", b.id],
    queryFn: () =>
      api<{ id: string; title: string }[]>("ai/conversations", b.id),
    enabled: open || full,
  });
  const prompts = [
    t("How much did I sell today?", "តើថ្ងៃនេះខ្ញុំលក់បានប៉ុន្មាន?"),
    t("Show sales for the last 7 days", "បង្ហាញក្រាហ្វការលក់ ៧ ថ្ងៃចុងក្រោយ"),
    t("Which products should I restock?", "តើទំនិញណាខ្លះជិតអស់ស្តុក?"),
    t("What are my top products?", "តើផលិតផលណាលក់ដាច់ជាងគេ?"),
  ];
  const problem = t(
    "Unable to load the answer. Check access or try again.",
    "មិនអាចបង្ហាញចម្លើយ។ ពិនិត្យសិទ្ធិ ឬសាកម្ដងទៀត។",
  );
  useEffect(() => {
    const area = messages.current;
    if (!area) return;
    const latest = area.querySelector("article:last-of-type");
    area.scrollTop =
      pending || !latest
        ? area.scrollHeight
        : area.scrollTop +
          latest.getBoundingClientRect().top -
          area.getBoundingClientRect().top -
          8;
  }, [delta, pending, turns, open, full]);
  async function send(text: string, scope = filters) {
    if (!text.trim() || pending) return;
    setPending(text);
    edit("");
    append("");
    fail("");
    list(false);
    copy("");
    try {
      const response = await request("ai/chat", b.id, {
        question: text,
        filters: scope,
        conversation_id: thread || null,
        language,
      });
      const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "",
        complete = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event = JSON.parse(line);
          if (event.delta) append((v) => v + event.delta);
          if (event.turn) {
            complete = true;
            select(event.conversation_id);
            setTurns((old) => [...old, event.turn]);
          }
        }
      }
      if (!complete) throw new Error();
      void threads.refetch();
    } catch {
      fail(problem);
      edit(text);
    } finally {
      setPending("");
      append("");
    }
  }
  async function load(id: string) {
    if (pending) return;
    fail("");
    list(false);
    try {
      setTurns(id ? await api<Turn[]>("ai/conversations/" + id, b.id) : []);
      select(id);
      edit("");
    } catch {
      fail(problem);
    }
  }
  async function manage(id: string, title: string, remove: boolean) {
    if (pending) return;
    const next = remove
      ? null
      : window.prompt(t("Conversation name", "ឈ្មោះការសន្ទនា"), title);
    if (
      remove
        ? !window.confirm(t("Delete conversation?", "លុបការសន្ទនានេះ?"))
        : !next?.trim()
    )
      return;
    try {
      await api(
        "ai/conversations/" + id,
        b.id,
        remove ? undefined : { title: next },
        remove ? "DELETE" : "PATCH",
      );
      if (remove && thread === id) void load("");
      void threads.refetch();
    } catch {
      fail(problem);
    }
  }
  if (!open && !full)
    return (
      <button
        className="float-ai"
        aria-label="Open AI Assistant"
        onClick={() => show(true)}
      >
        <Sparkles size={24} />
      </button>
    );
  return (
    <div
      className={full ? "assistant large" : "assistant small"}
      role="region"
      aria-label="AI Assistant"
    >
      <div className="ai-head">
        <Sparkles color="var(--accent)" size={19} />
        <strong>{t("AI Assistant", "ជំនួយការ AI")}</strong>
        <span className="demo">
          {provider === "Mock" ? t("Mock", "សាកល្បង") : "OpenAI"}
        </span>
        <span className="grow" />
        <button
          title={t("New conversation", "សន្ទនាថ្មី")}
          disabled={!!pending}
          onClick={() => load("")}
        >
          <Plus />
        </button>
        <button title={t("History", "ប្រវត្តិ")} onClick={() => list(!history)}>
          {history ? <X /> : <History />}
        </button>
        <button
          title={full ? t("Dock", "បង្រួម") : t("Maximize", "ពង្រីក")}
          onClick={() => {
            show(true);
            expand(!full);
          }}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
        <button
          title={t("Minimize", "លាក់")}
          onClick={() => {
            show(false);
            if (full) expand(false);
          }}
        >
          <Minus />
        </button>
      </div>
      {history ? (
        <div className="threads">
          {!threads.data?.length && (
            <p>{t("No conversations yet", "មិនទាន់មានការសន្ទនា")}</p>
          )}
          {threads.data?.map((x) => (
            <div key={x.id}>
              <button disabled={!!pending} onClick={() => load(x.id)}>
                {x.title}
              </button>
              <button
                title="Rename"
                onClick={() => manage(x.id, x.title, false)}
              >
                <Pencil />
              </button>
              <button
                title="Delete"
                onClick={() => manage(x.id, x.title, true)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="conversation" ref={messages}>
          {!pending && !turns.length && (
            <div className="starter">
              <span>
                <Sparkles size={27} />
              </span>
              <h2>{t("What would you like to explore?", "តើអ្នកចង់ដឹងពីអ្វី?")}</h2>
              <p>
                {provider === "Mock"
                  ? t(
                      "Local demo · rule-based answers using your selected data",
                      "សាកល្បងក្នុងម៉ាស៊ីន · ឆ្លើយតាមក្បួនពីទិន្នន័យដែលបានជ្រើស",
                    )
                  : t(
                      "Your question is sent to OpenAI. Leave out personal information.",
                      "សំណួរនឹងផ្ញើទៅ OpenAI។ សូមជៀសវាងព័ត៌មានផ្ទាល់ខ្លួន។",
                    )}
              </p>
              {prompts.map((p) => (
                <button key={p} onClick={() => send(p)}>
                  {p}
                  <ArrowUp size={15} />
                </button>
              ))}
            </div>
          )}
          {turns.map((turn) => (
            <article key={turn.id}>
              <div className="question">{turn.question}</div>
              <section className="reply" lang={turn.answer.language}>
                <small>
                  {turn.answer.provider} · {turn.answer.start} –{" "}
                  {turn.answer.end} ·{" "}
                  {b.branches.find((x) => x.id === turn.filters.branch)?.name ??
                    t("All branches", "គ្រប់សាខា")}{" "}
                  · {turn.filters.currency}
                </small>
                <Markdown
                  skipHtml
                  allowedElements={[
                    "p",
                    "strong",
                    "em",
                    "br",
                    "ul",
                    "ol",
                    "li",
                  ]}
                >
                  {turn.answer.text}
                </Markdown>
                {!!turn.answer.chart && (
                  <ChartResult raw={turn.answer.chart} b={b} mid={turn.id} />
                )}
                <div className="actions">
                  <button
                    title={t("Copy", "ចម្លង")}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(turn.answer.text);
                        copy(turn.id);
                      } catch {
                        fail(problem);
                      }
                    }}
                  >
                    <Copy />
                    {copied === turn.id ? t("Copied", "បានចម្លង") : ""}
                  </button>
                  <button
                    title={t("Regenerate", "ឆ្លើយឡើងវិញ")}
                    disabled={!!pending}
                    onClick={() => send(turn.question, turn.filters)}
                  >
                    <RotateCw />
                  </button>
                </div>
              </section>
            </article>
          ))}
          {pending && (
            <>
              <div className="question">{pending}</div>
              <div className="thinking" aria-live="polite">
                {delta || (
                  <>
                    <LoaderCircle className="spin" size={16} />
                    {t("Checking your data…", "កំពុងពិនិត្យទិន្នន័យ…")}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(question.trim());
        }}
      >
        <div>
          <Select
            label={t("Reply language", "ភាសាឆ្លើយតប")}
            align="start"
            icon={Languages}
            value={language}
            onChange={reply}
            options={[
              { value: "auto", label: t("Auto language", "ភាសាស្វ័យប្រវត្តិ") },
              { value: "km", label: "ខ្មែរ" },
              { value: "en", label: "English" },
            ]}
          />
          <small>
            {filters.start} – {filters.end} · {filters.currency}
          </small>
        </div>
        <div>
          <textarea
            aria-label="Ask a question"
            rows={1}
            disabled={!!pending}
            value={question}
            maxLength={700}
            onChange={(e) => edit(e.target.value)}
            placeholder={t("Ask about your business…", "សួរអំពីអាជីវកម្មរបស់អ្នក…")}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                void send(question.trim());
              }
            }}
          />
          <button
            className="primary"
            aria-label="Send"
            disabled={!question.trim() || !!pending}
          >
            <ArrowUp />
          </button>
        </div>
      </form>
    </div>
  );
}
