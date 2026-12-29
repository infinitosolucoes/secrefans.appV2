"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { Copy, Plus, Send, Square, Trash2 } from "lucide-react";
import Markdown from "react-markdown";
import {
  chatError,
  chatErrors,
  MAX_MESSAGE_LENGTH,
  type ChatEvent,
  type ChatMessage,
  type Conversation,
  type Page,
} from "./protocol";

const base = "/api/sofia/conversations";
const fanSuggestions = [
  ["Encontrar criadores", "Como encontro criadores no site?"],
  ["Minha conta", "Como edito meu perfil e acesso a segurança da conta?"],
  ["Quero ser criador", "Como passo de fã para criador na mesma conta?"],
  ["Pedir suporte", "Como envio uma dúvida para a equipe de suporte?"],
] as const;
const creatorSuggestions = [
  ["Criar uma legenda", "Ajude-me a criar uma legenda não explícita para divulgar meu perfil."],
  ["Ideias de conteúdo", "Sugira ideias não explícitas de conteúdo e divulgação para meu perfil."],
  ["Planejar a semana", "Ajude-me a planejar uma semana de publicações."],
  ["Conhecer o SecretFans", "Como começo a usar o SecretFans como criador?"],
] as const;
const actionClass =
  "rounded-lg border border-border px-3 py-2 text-sm text-ink hover:bg-surface-alt disabled:opacity-50";
type History = Page<ChatMessage> & { conversation: Conversation };
type Turn = { requestId: string; conversationId?: string } & (
  { message: string } | { retryOf: string }
);

async function responseData<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(chatError(data.code));
  return data as T;
}

const pageURL = (path: string, cursor?: string | null) =>
  cursor ? `${path}?cursor=${encodeURIComponent(cursor)}` : path;

function Avatar() {
  const [originalFailed, setOriginalFailed] = useState(false);
  return (
    <Image
      alt=""
      unoptimized
      src={originalFailed ? "/brand/simbolo-coracao-cadeado.png" : "/brand/sofia.webp"}
      onError={() => setOriginalFailed(true)}
      width={44}
      height={44}
      className="size-11 shrink-0 rounded-full bg-surface-alt object-cover object-top"
    />
  );
}

export function SofiaChat({
  fan = false,
  compact = false,
  enabled = true,
}: {
  fan?: boolean;
  compact?: boolean;
  enabled?: boolean;
}) {
  const [list, setList] = useState<Page<Conversation>>({ items: [], cursor: null });
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [history, setHistory] = useState<Page<ChatMessage>>({ items: [], cursor: null });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Turn | null>(null);
  const [live, setLive] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [resend, setResend] = useState<Turn | null>(null);
  const active = useRef<AbortController | null>(null);
  const composing = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const followOutput = useRef(true);
  const locked = pending !== null || loading;

  useEffect(() => {
    const controller = new AbortController();
    fetch(base, { signal: controller.signal })
      .then(responseData<Page<Conversation>>)
      .then(setList)
      .catch(() => {
        if (!controller.signal.aborted) setFeedback(chatErrors.unavailable);
      });
    return () => {
      controller.abort();
      active.current?.abort();
    };
  }, []);

  useEffect(() => {
    const element = log.current;
    if (element && followOutput.current) element.scrollTop = element.scrollHeight;
  }, [history.items, live, pending]);

  async function refreshList(cursor?: string | null) {
    const result = await responseData<Page<Conversation>>(await fetch(pageURL(base, cursor)));
    setList((previous) => ({
      ...result,
      items: cursor
        ? [
            ...previous.items,
            ...result.items.filter((item) => !previous.items.some(({ id }) => id === item.id)),
          ]
        : result.items,
    }));
  }

  async function refreshHistory(id: string, cursor?: string | null) {
    const result = await responseData<History>(await fetch(pageURL(`${base}/${id}`, cursor)));
    setSelected(result.conversation);
    setHistory((previous) => ({
      ...result,
      items: cursor ? [...result.items, ...previous.items] : result.items,
    }));
    return result;
  }

  function reset() {
    setSelected(null);
    setHistory({ items: [], cursor: null });
    setDraft("");
    setFeedback("");
    setResend(null);
    setConfirmDelete(false);
    composing.current?.focus();
  }

  async function navigate(action: () => Promise<unknown>) {
    setLoading(true);
    setConfirmDelete(false);
    setFeedback("");
    setResend(null);
    try {
      await action();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : chatErrors.unavailable);
    } finally {
      setLoading(false);
    }
  }

  async function send(turn: Turn) {
    if (!enabled || active.current || loading) return;
    const controller = new AbortController();
    active.current = controller;
    followOutput.current = true;
    setPending(turn);
    setLive("");
    setResend(null);
    setFeedback("");
    setConfirmDelete(false);
    let conversationId = turn.conversationId;
    let started = false;
    let completed = false;
    let nextAttempt: Turn | null = null;
    try {
      const response = await fetch("/api/sofia/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(turn),
        signal: controller.signal,
      });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/x-ndjson")) {
        const result = await responseData<{ status: string; conversationId?: string }>(response);
        conversationId = result.conversationId ?? conversationId;
        completed = true;
        if (result.status === "pending") {
          setFeedback(chatErrors.busy);
          nextAttempt = turn;
        } else if (result.status !== "complete") {
          setFeedback(chatError(result.status));
          if (result.status === "failed" || result.status === "cancelled") {
            // Se não há resposta persistida, a solicitação falhou antes da criação da mensagem.
            nextAttempt = { ...turn, requestId: crypto.randomUUID() };
          }
        }
      } else {
        const decoder = new TextDecoder();
        let buffer = "";
        const reader = response.body?.getReader();
        if (!reader) throw new Error(chatErrors.failed);
        try {
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let newline = buffer.indexOf("\n");
            while (newline >= 0) {
              const event = JSON.parse(buffer.slice(0, newline)) as ChatEvent;
              buffer = buffer.slice(newline + 1);
              if (event.type === "start") {
                conversationId = event.conversationId;
                started = true;
                setDraft("");
              } else if (event.type === "text") {
                setLive((text) => text + event.delta);
              } else if (event.type === "end") {
                completed = true;
                if (event.status !== "complete") setFeedback(chatErrors[event.status]);
                if (!started && event.status === "failed")
                  nextAttempt = { ...turn, requestId: crypto.randomUUID() };
              }
              newline = buffer.indexOf("\n");
            }
          }
        } finally {
          reader.releaseLock();
        }
        if (!completed) throw new Error(chatErrors.failed);
      }
      setDraft("");
    } catch (error) {
      setFeedback(
        controller.signal.aborted
          ? chatErrors.cancelled
          : error instanceof Error
            ? error.message
            : chatErrors.failed,
      );
      if (
        !completed &&
        (controller.signal.aborted ||
          !Object.values(chatErrors).includes(error instanceof Error ? error.message : ""))
      ) {
        nextAttempt = turn;
      }
    } finally {
      if (conversationId) {
        try {
          const updated = await refreshHistory(conversationId);
          const response = updated.items.find(
            (item) => item.request_id === turn.requestId && item.role === "assistant",
          );
          if (response && response.status !== "pending") nextAttempt = null;
        } catch {
          if (started)
            setFeedback("Não foi possível atualizar o histórico. Abra a conversa novamente.");
        }
      }
      await refreshList().catch(() => {});
      setResend(nextAttempt);
      setLive("");
      setPending(null);
      active.current = null;
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft.trim())
      void send({
        requestId: crypto.randomUUID(),
        conversationId: selected?.id,
        message: draft.trim(),
      });
  }

  const latest = history.items.at(-1);
  const retryable =
    latest?.role === "assistant" && (latest.status === "cancelled" || latest.status === "failed");
  const title = selected?.title ?? "Nova conversa";

  return (
    <section
      aria-label="Chat da Sofia"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface"
    >
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <Avatar />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">Sofia AI</p>
          <p className="text-xs text-ink-muted">Assistente virtual do SecretFans</p>
        </div>
        {compact && (
          <Link className={actionClass} href={fan ? "/mensagens/sofia" : "/estudio/sofia"}>
            Abrir histórico
          </Link>
        )}
        <button
          type="button"
          className={actionClass}
          onClick={reset}
          disabled={locked}
          aria-label="Nova conversa"
        >
          <Plus size={17} aria-hidden="true" />
        </button>
      </header>
      <div
        className={
          compact ? "flex min-h-0 flex-1 flex-col" : "flex min-h-0 flex-1 flex-col md:flex-row"
        }
      >
        {!compact && (
          <nav
            aria-label="Histórico de conversas"
            className="max-h-40 shrink-0 overflow-auto border-b border-border p-3 md:max-h-none md:w-56 md:border-b-0 md:border-r"
          >
            <p className="mb-2 text-sm font-semibold text-ink">Conversas</p>
            {!list.items.length && (
              <p className="text-sm text-ink-muted">Nenhuma conversa ainda.</p>
            )}
            {list.items.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                aria-current={selected?.id === item.id ? "true" : undefined}
                className="block w-full truncate rounded-lg px-2 py-2 text-left text-sm text-ink hover:bg-surface-alt aria-current:bg-surface-alt"
                onClick={() => {
                  followOutput.current = true;
                  void navigate(() => refreshHistory(item.id));
                }}
              >
                {item.title}
              </button>
            ))}
            {list.cursor && (
              <button
                type="button"
                disabled={locked}
                className={actionClass}
                onClick={() => void navigate(() => refreshList(list.cursor))}
              >
                Mais conversas
              </button>
            )}
          </nav>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
            <p className="truncate text-sm font-medium text-ink">{title}</p>
            {selected && !confirmDelete && (
              <button
                type="button"
                aria-label="Excluir conversa"
                ref={deleteButton}
                disabled={locked}
                className={actionClass}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          {confirmDelete && selected && (
            <div
              role="group"
              aria-label="Confirmar exclusão"
              className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 text-sm"
            >
              <span>Excluir esta conversa?</span>
              <button
                type="button"
                autoFocus
                className={actionClass}
                onClick={() => {
                  setConfirmDelete(false);
                  requestAnimationFrame(() => deleteButton.current?.focus());
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={actionClass}
                onClick={() =>
                  void navigate(async () => {
                    const response = await fetch(`${base}/${selected.id}`, { method: "DELETE" });
                    if (!response.ok) await responseData(response);
                    reset();
                    await refreshList();
                    setFeedback("Conversa excluída.");
                  })
                }
              >
                Excluir
              </button>
            </div>
          )}
          <div
            ref={log}
            onScroll={(event) => {
              const element = event.currentTarget;
              followOutput.current =
                element.scrollHeight - element.scrollTop - element.clientHeight < 80;
            }}
            className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4"
            aria-label="Mensagens"
          >
            {history.cursor && (
              <button
                type="button"
                disabled={locked}
                className={actionClass}
                onClick={() => {
                  followOutput.current = false;
                  if (selected) void navigate(() => refreshHistory(selected.id, history.cursor));
                }}
              >
                Mensagens anteriores
              </button>
            )}
            {!selected && !pending && (
              <div className="space-y-3">
                <p className="text-ink">
                  Olá! Eu sou a Sofia, sua assistente de inteligência artificial. Como posso ajudar
                  você hoje?
                </p>
                {enabled && (
                  <div className="flex flex-wrap gap-2">
                    {(fan ? fanSuggestions : creatorSuggestions).map(([label, prompt]) => (
                      <button
                        type="button"
                        key={label}
                        className={actionClass}
                        onClick={() => {
                          setDraft(prompt);
                          composing.current?.focus();
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {history.items.map((item) => (
              <article
                key={item.id}
                aria-label={item.role === "user" ? "Sua mensagem" : "Resposta da Sofia"}
                className={
                  item.role === "user"
                    ? "ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl bg-surface-alt p-3 text-sm text-ink"
                    : "max-w-[95%] text-sm text-ink"
                }
              >
                {item.role === "user" ? item.content : <Reply text={item.content} />}
                {item.role === "assistant" && item.status !== "complete" && (
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.status === "pending" ? "Resposta em andamento." : chatErrors[item.status]}
                  </p>
                )}
                {item.role === "assistant" && item.content && (
                  <button
                    type="button"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink"
                    onClick={() => {
                      void navigator.clipboard.writeText(item.content).then(
                        () => setFeedback("Resposta copiada."),
                        () => setFeedback("Não foi possível copiar a resposta."),
                      );
                    }}
                  >
                    <Copy size={13} aria-hidden="true" /> Copiar resposta
                  </button>
                )}
              </article>
            ))}
            {pending &&
              "message" in pending &&
              !history.items.some(({ request_id }) => request_id === pending.requestId) && (
                <p className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-2xl bg-surface-alt p-3 text-sm">
                  {pending.message}
                </p>
              )}
            {live && <Reply text={live} />}
            {enabled && (resend || retryable) && !locked && (
              <button
                type="button"
                className={actionClass}
                onClick={() => {
                  if (resend) void send(resend);
                  else if (latest)
                    void send({
                      conversationId: selected?.id,
                      requestId: crypto.randomUUID(),
                      retryOf: latest.request_id,
                    });
                }}
              >
                Tentar novamente
              </button>
            )}
          </div>
          <p role="status" className="px-4 text-sm text-ink-muted">
            {feedback ||
              (!enabled
                ? chatErrors.unavailable
                : pending
                  ? live
                    ? "Sofia está respondendo…"
                    : "Sofia está preparando a resposta…"
                  : loading
                    ? "Carregando…"
                    : "")}
          </p>
          <p className="px-3 py-1 text-xs text-ink-muted">
            Não envie dados pessoais ou senhas.{" "}
            <Link className="text-accent-text underline" href="/mensagens/suporte">
              Falar com a equipe
            </Link>
          </p>
          <form className="flex items-end gap-2 border-t border-border p-3" onSubmit={submit}>
            <textarea
              ref={composing}
              aria-label="Mensagem para a Sofia"
              placeholder="Converse com a Sofia…"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setResend(null);
              }}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={2}
              disabled={!enabled || locked}
              className="min-w-0 flex-1 resize-none rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
            {pending ? (
              <button
                type="button"
                className={actionClass}
                aria-label="Interromper resposta"
                onClick={() => active.current?.abort()}
              >
                <Square size={18} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                className={actionClass}
                aria-label="Enviar mensagem"
                disabled={!enabled || locked || !draft.trim()}
              >
                <Send size={18} aria-hidden="true" />
              </button>
            )}
          </form>
          <p className="px-4 pb-3 text-xs text-ink-muted">
            As mensagens são processadas por IA. Evite enviar dados pessoais ou conteúdo íntimo.
          </p>
        </div>
      </div>
    </section>
  );
}

function Reply({ text }: { text: string }) {
  return (
    <div className="space-y-2 break-words text-sm text-ink">
      <Markdown
        skipHtml
        allowedElements={[
          "p",
          "br",
          "strong",
          "em",
          "a",
          "ul",
          "ol",
          "li",
          "code",
          "pre",
          "blockquote",
          "h2",
          "h3",
          "h4",
        ]}
        unwrapDisallowed
        components={{
          a: ({ href, children }) =>
            href && ["/como-comecar", "/termos", "/privacidade", "/mensagens/suporte", "/estudio/verificacao", "/notificacoes", "/conta/perfil", "/conta/seguranca", "/explorar"].includes(href) ? (
              <Link href={href} className="underline">
                {children}
              </Link>
            ) : (
              <span>{children}</span>
            ),
          ul: ({ children }) => <ul className="list-disc pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5">{children}</ol>,
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

export function SofiaLauncher({ fan = false, enabled }: { fan?: boolean; enabled: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        ref={opener}
        aria-label="Conversar com a Sofia"
        aria-haspopup="dialog"
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex items-center gap-2 rounded-full border border-border bg-surface p-1.5 pr-4 text-sm font-semibold text-ink shadow-lg md:bottom-6 md:right-6"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Avatar /> Sofia
      </button>
      <dialog
        ref={dialog}
        aria-label="Sofia AI"
        onClose={() => {
          setOpen(false);
          opener.current?.focus();
        }}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-surface p-3 text-ink backdrop:bg-black/50 md:inset-auto md:bottom-6 md:right-6 md:h-[min(680px,90dvh)] md:w-[440px] md:rounded-2xl"
      >
        <div className="flex h-full flex-col gap-2">
          <button
            type="button"
            autoFocus
            className={`${actionClass} self-end`}
            onClick={() => dialog.current?.close()}
          >
            Fechar chat
          </button>
          <div className="min-h-0 flex-1">
            {open && <SofiaChat compact fan={fan} enabled={enabled} />}
          </div>
        </div>
      </dialog>
    </>
  );
}
