import { destinyModel } from "@/server/sofia/destiny";
import { runtimePolicy, ratesFor } from "@/server/sofia/finops";
import { after } from "next/server";
import { PAID_FEATURES_ENABLED } from "@/lib/launch";
import { z } from "zod";
import { chatInput, type ChatEvent } from "@/features/sofia/protocol";
import { createServiceSupabase } from "@/server/auth/supabase";
import { reportError } from "@/server/monitoring";
import { userForSofia, sameOrigin, sofiaConfigured } from "@/server/sofia/access";
import { blockBoundary, gatewayMessages, sofiaRules, supportAnswer } from "@/server/sofia/content";
import { createSofiaGateway, MODERATION_MODEL, TurnUsage } from "@/server/sofia/gateway";
import { sofiaModelOverride } from "@/server/sofia/models";

export const maxDuration = 90;
const encoder = new TextEncoder();
const preflightCodes: Record<string, number> = {
  forbidden: 403,
  unavailable: 503,
  missing: 404,
  busy: 409,
  limit: 429,
  conflict: 409,
};
const reserved = z.object({
  code: z.literal("reserved"),
  retryMessage: z.string().nullable(),
  model: z.string(),
  maxOutputTokens: z.number().int(),
  prompt: z.string(),
});
const begun = z.object({
  conversationId: z.uuid(),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
});

const upstreamErrorCode = z
  .string()
  .regex(/^[a-z]{2,20}(?:_[a-z]{2,20}){1,4}$/)
  .max(64)
  .optional()
  .catch(undefined);
const gatewayFailure = z.object({
  type: upstreamErrorCode,
  statusCode: z.number().int().min(400).max(599).optional(),
  cause: z
    .object({
      data: z
        .object({ error: z.object({ type: upstreamErrorCode, code: upstreamErrorCode }) })
        .optional(),
    })
    .optional()
    .catch(undefined),
  message: z.string().optional(),
});

async function boundedJSON(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty body");
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode()) as unknown;
      bytes += value.length;
      if (bytes > 14000) {
        await reader.cancel();
        throw new Error("large body");
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ code: "forbidden" }, { status: 403 });
  const access = await userForSofia();
  if (!access.user) return Response.json({ code: "forbidden" }, { status: access.status });
  const input = chatInput.safeParse(await boundedJSON(request).catch(() => null));
  if (!input.success) return Response.json({ code: "invalid" }, { status: 400 });
  if (!sofiaConfigured()) return Response.json({ code: "unavailable" }, { status: 503 });

  const db = createServiceSupabase();
  const args = { p_creator: access.user.id, p_request: input.data.requestId };
  const { data, error } = await db.rpc("sofia_reserve", {
    ...args,
    p_conversation: input.data.conversationId,
    p_retry: "retryOf" in input.data ? input.data.retryOf : undefined,
  });
  const code = z.object({ code: z.string() }).safeParse(data);
  if (error || !code.success) return Response.json({ code: "unavailable" }, { status: 503 });
  if (code.data.code === "existing")
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  const setup = reserved.safeParse(data);
  if (!setup.success)
    return Response.json(
      { code: code.data.code },
      { status: preflightCodes[code.data.code] ?? 503 },
    );
  const message = "message" in input.data ? input.data.message : (setup.data.retryMessage ?? "");

  const abort = new AbortController();
  const clientAbort = () => abort.abort();
  const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(65000)]);
  if (request.signal.aborted) clientAbort();
  else request.signal.addEventListener("abort", clientAbort, { once: true });

  let disconnected = false;
  let execution: Promise<void>;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const emit = (event: ChatEvent) => {
        if (disconnected || abort.signal.aborted) return;
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      execution = (async () => {
        const usage = new TurnUsage();
        let status: Extract<ChatEvent, { type: "end" }>["status"] = "failed";
        let approvedText = "";
        let operation: string | null = null;
        let phase = "catalog";
        try {
          signal.throwIfAborted();
          const policy = await runtimePolicy();
          const destiny = await destinyModel(signal, policy?.model);
          if (destiny) usage.setDestinyRate(destiny, ratesFor(policy, destiny));
          const modelOverride = destiny ?? sofiaModelOverride();
          const moderationModel = modelOverride ?? MODERATION_MODEL;
          const generationModel = modelOverride ?? setup.data.model;
          const gateway = createSofiaGateway(moderationModel);
          operation = moderationModel;
          phase = "input_review";
          const check = await gateway.approve({ text: message }, signal);
          usage.add(operation, check.usage);
          operation = null;
          if (!check.approved) {
            status = "blocked";
            return;
          }
          phase = "history";
          const { data: started, error: startError } = await db.rpc("sofia_begin", {
            ...args,
            p_message: message,
          });
          if (startError) throw startError;
          const turn = begun.parse(started);
          emit({ type: "start", conversationId: turn.conversationId });

          const persist = async (delta: string) => {
            signal.throwIfAborted();
            phase = "persist";
            const next = approvedText + delta;
            // Persistir antes de entregar: o histórico contém todos os blocos exibidos.
            const { data: saved, error: saveError } = await db
              .from("sofia_messages")
              .update({ content: next })
              .eq("request_id", args.p_request)
              .eq("role", "assistant")
              .eq("status", "pending")
              .select("id")
              .maybeSingle();
            if (saveError || !saved) throw new Error("checkpoint failed");
            approvedText = next;
            emit({ type: "text", delta });
          };
          const answer = supportAnswer(message, PAID_FEATURES_ENABLED);
          if (answer) {
            await persist(answer);
            status = "complete";
            return;
          }

          const { data: sources, error: knowledgeError } = await db
            .from("sofia_knowledge")
            .select("title,content,source_path")
            .eq("published", true)
            .order("id")
            .limit(6);
          if (knowledgeError) throw knowledgeError;
          const generationAbort = new AbortController();
          phase = "generation";
          operation = generationModel;
          const result = await gateway.generate(
            operation,
            sofiaRules + "\n" + setup.data.prompt,
            gatewayMessages(turn.history, [
              ...sources,
              {
                title: "Ajuda para fãs",
                source_path: "/mensagens/suporte",
                content:
                  "Explore perfis em /explorar. Veja conversas em /mensagens e Notificações (ícone do sino, também chamado Alertas no celular) em /notificacoes, fora do menu da conta. No menu da conta, Meu perfil permite editar o perfil e Segurança abre /conta/seguranca. Para suporte humano, escreva em /mensagens/suporte e toque em Enviar mensagem. A conversa com Sofia é separada.",
              },
              {
                title: "Como publicar",
                source_path: "/estudio/verificacao",
                content:
                  "Fãs podem usar a mesma conta. No menu, escolha Quero ser criador ou Creator Studio > Iniciar verificação. Envie documentos só no formulário de verificação. Após aprovação, em /estudio/publicar, use Fotos e vídeos > Adicionar para JPG, PNG, WebP ou MP4." +
                  (PAID_FEATURES_ENABLED
                    ? ""
                    : " Publicações são gratuitas e públicas. Vendas de conteúdo e assinaturas pagas estão indisponíveis."),
              },
            ]),
            setup.data.maxOutputTokens,
            AbortSignal.any([signal, generationAbort.signal]),
          );
          try {
            const publish = async (delta: string) => {
              if (!delta.trim() && !approvedText) return true;
              let reviewed;
              try {
                phase = "output_review";
                reviewed = await gateway.approve(
                  { before: approvedText.slice(-800), text: delta },
                  signal,
                );
              } catch (cause) {
                usage.add(moderationModel, undefined);
                throw cause;
              }
              usage.add(moderationModel, reviewed.usage);
              if (!reviewed.approved) return false;
              await persist(delta);
              return true;
            };

            let buffer = "";
            for await (const delta of result.textStream) {
              signal.throwIfAborted();
              buffer += delta;
              if (approvedText.length + buffer.length > 10000) throw new Error("response too long");
              // O Gemini tem limite por minuto. Revise respostas curtas em uma única chamada.
              let boundary = modelOverride && buffer.length < 800 ? 0 : blockBoundary(buffer);
              while (boundary) {
                if (!(await publish(buffer.slice(0, boundary)))) {
                  status = "blocked";
                  return;
                }
                buffer = buffer.slice(boundary);
                boundary = modelOverride && buffer.length < 800 ? 0 : blockBoundary(buffer);
              }
            }
            usage.add(operation, await result.totalUsage);
            operation = null;
            if (buffer && !(await publish(buffer))) {
              status = "blocked";
              return;
            }
            if (!approvedText.trim()) throw new Error("empty response");
            status = "complete";
          } finally {
            generationAbort.abort();
          }
        } catch (cause) {
          status = abort.signal.aborted ? "cancelled" : "failed";
          if (status === "failed") {
            const failure = gatewayFailure.safeParse(cause).data;
            const upstream = failure?.cause?.data?.error;
            const detail = failure?.message ?? "";
            reportError("sofia.chat", new Error("Generation failed"), {
              requestId: args.p_request,
              model: operation,
              phase,
              invalidDecision: detail === "Invalid moderation response" || undefined,
              emptyResponse: detail === "empty response" || undefined,
              gatewayStatus: failure?.statusCode,
              gatewayType: upstream?.type ?? failure?.type,
              gatewayCode: upstream?.code,
              paymentSetup:
                /payment method|customer verification|verify (?:your|the) (?:account|team)/i.test(
                  detail,
                ) || undefined,
              insufficientBalance:
                /insufficient (?:funds|credits|balance)|credit balance/i.test(detail) || undefined,
            });
          }
        } finally {
          if (operation) usage.add(operation, undefined);
          request.signal.removeEventListener("abort", clientAbort);
          try {
            const { error: finishError } = await db.rpc("sofia_finish", {
              ...args,
              p_status: status,
              ...usage.snapshot(),
            });
            if (finishError) throw finishError;
          } catch {
            status = "failed";
            reportError("sofia.finish", new Error("Could not finalize generation"));
          } finally {
            if (!disconnected) {
              emit({ type: "end", status });
              controller.close();
            }
          }
        }
      })();
    },
    cancel() {
      disconnected = true;
      clientAbort();
    },
  });
  after(() => execution);
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
