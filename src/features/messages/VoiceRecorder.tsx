"use client";

import { Mic, Send, Square, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button } from "@/components/ui";
import { encodeVoice, SAMPLE_RATE, validVoice, VOICE_LIMIT, voiceTime } from "./voice";

type Draft = { id: string; url: string; blob: Blob };
type Phase = "idle" | "permission" | "recording" | "processing" | "preview" | "sending";

export function VoiceRecorder({
  conversationId,
  enabled,
  children,
}: {
  conversationId: string;
  enabled: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState("");
  const generation = useRef({ value: 0 }).current;
  const recorder = useRef<MediaRecorder | null>(null);
  const preview = useRef<HTMLAudioElement>(null);

  function stop() {
    const current = recorder.current;
    if (!current) return;
    recorder.current = null;
    if (current.state !== "inactive") current.stop();
    current.stream.getTracks().forEach((t) => t.stop());
  }

  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      generation.value++;
      stop();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, [generation]);
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.url);
    },
    [draft],
  );

  function reset(message = "") {
    generation.value++;
    stop();
    setDraft(undefined);
    setError(message);
    setPhase("idle");
  }

  async function start() {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined" ||
      typeof OfflineAudioContext === "undefined"
    ) {
      setError("Este navegador não permite gravar áudio. Use um navegador atualizado com HTTPS.");
      return;
    }
    const token = ++generation.value;
    setError("");
    setPhase("permission");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (generation.value !== token || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        if (generation.value === token) reset();
        return;
      }
      const recording = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recording.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recording.onerror = () => {
        if (generation.value === token) reset("A gravação foi interrompida. Tente novamente.");
      };
      const started = performance.now();
      const clock = window.setInterval(() => {
        const elapsed = Math.floor((performance.now() - started) / 1000);
        if (generation.value !== token) return;
        setSeconds(elapsed);
        if (elapsed >= VOICE_LIMIT) stop();
      }, 200);
      recording.onstop = async () => {
        window.clearInterval(clock);
        if (generation.value !== token) return;
        stop();
        setPhase("processing");
        try {
          const encoded = await new Blob(parts, { type: recording.mimeType }).arrayBuffer();
          const audio = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(encoded);
          const bytes = encodeVoice(audio.getChannelData(0));
          if (generation.value !== token) return;
          if (!validVoice(bytes))
            return reset("Áudio muito curto. Grave por pelo menos um segundo.");
          const blob = new Blob([bytes], { type: "audio/wav" });
          setDraft({ id: crypto.randomUUID(), blob, url: URL.createObjectURL(blob) });
          setPhase("preview");
        } catch {
          if (generation.value === token)
            reset("Não foi possível preparar o áudio. Grave novamente.");
        }
      };
      recorder.current = recording;
      try {
        recording.start();
      } catch (e) {
        window.clearInterval(clock);
        throw e;
      }
      setSeconds(0);
      setPhase("recording");
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      if (generation.value === token)
        reset(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Microfone bloqueado. Permita o acesso ao microfone nas configurações do site."
            : "Não foi possível acessar o microfone. Verifique o dispositivo e tente novamente.",
        );
    }
  }

  async function send() {
    if (!draft || phase !== "preview") return;
    preview.current?.pause();
    setPhase("sending");
    setError("");
    try {
      const res = await fetch(`/api/mensagens/audio/${draft.id}?conversation=${conversationId}`, {
        method: "POST",
        body: draft.blob,
        redirect: "error",
        signal: AbortSignal.timeout(60000),
      });
      if (res.status !== 204) throw new Error();
      reset();
      router.refresh();
    } catch {
      setError("Não foi possível enviar o áudio. Tente novamente ou descarte a gravação.");
      setPhase("preview");
    }
  }

  return (
    <>
      {error && <Alert tone="error">{error}</Alert>}
      {phase === "idle" ? (
        <div className="flex items-center gap-2">
          {children}
          {enabled && (
            <Button
              type="button"
              aria-label="Gravar áudio"
              title="Gravar áudio"
              className="size-12 shrink-0 px-0!"
              onClick={start}
            >
              <Mic className="size-5 shrink-0" aria-hidden />
            </Button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-3xl bg-surface-alt p-1">
          <Button
            type="button"
            variant="ghost"
            aria-label="Descartar áudio"
            className="size-11 shrink-0 px-0!"
            onClick={() => reset()}
            disabled={phase === "sending"}
          >
            <Trash2 className="size-5 shrink-0 text-danger" aria-hidden />
          </Button>
          {draft ? (
            <>
              <audio
                ref={preview}
                controls
                src={draft.url}
                aria-label="Ouvir antes de enviar"
                className="h-11 min-w-0 flex-1"
              />
              <Button
                type="button"
                aria-label="Enviar áudio"
                title="Enviar áudio"
                className="size-12 shrink-0 px-0!"
                onClick={send}
                loading={phase === "sending"}
              >
                <Send className="size-5 shrink-0" aria-hidden />
              </Button>
            </>
          ) : phase === "recording" ? (
            <>
              <div className="flex flex-1 items-center justify-center gap-2 text-ink">
                <span className="size-2.5 rounded-full bg-danger motion-safe:animate-pulse" />
                <span className="sr-only sm:not-sr-only">Gravando</span>
                <span role="timer" className="type-label tabular-nums">
                  {voiceTime(seconds)} / {voiceTime(VOICE_LIMIT)}
                </span>
              </div>
              <Button
                type="button"
                aria-label="Parar gravação"
                title="Parar gravação"
                onClick={stop}
                className="size-12 shrink-0 px-0!"
              >
                <Square className="size-4 shrink-0 fill-current" aria-hidden />
              </Button>
            </>
          ) : (
            <span role="status" className="type-label text-ink">
              {phase === "permission" ? "Aguardando o microfone…" : "Preparando áudio…"}
            </span>
          )}
        </div>
      )}
    </>
  );
}
