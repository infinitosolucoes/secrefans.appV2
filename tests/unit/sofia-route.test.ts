import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TurnUsage } from "@/server/sofia/gateway";
import { GEMINI_FLASH_LITE } from "@/server/sofia/models";

const stub = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  approve: vi.fn(),
  generate: vi.fn(),
  gateway: vi.fn(),
  after: vi.fn(),
  report: vi.fn(),
}));
vi.mock("next/server", () => ({ after: stub.after }));
vi.mock("@/server/monitoring", () => ({ reportError: stub.report }));
vi.mock("@/server/auth/supabase", () => ({
  createServiceSupabase: () => ({ rpc: stub.rpc, from: stub.from }),
}));
vi.mock("@/server/sofia/access", () => ({
  userForSofia: async () => ({ user: { id: "authenticated-creator" } }),
  sameOrigin: () => true,
  sofiaConfigured: () => true,
}));
vi.mock("@/server/sofia/gateway", async (real) => ({
  ...(await real<typeof import("@/server/sofia/gateway")>()),
  createSofiaGateway: stub.gateway,
}));

import { POST } from "@/app/api/sofia/chat/route";

const requestId = "10000000-0000-4000-a000-000000000001";
const conversationId = "10000000-0000-4000-a000-000000000002";
const usage = { inputTokens: 20, outputTokens: 10 };
const request = (signal?: AbortSignal, message = "Planejar a semana") =>
  new Request("https://secretfans.test/api/sofia/chat", {
    method: "POST",
    body: JSON.stringify({ requestId, message }),
    signal,
  });

beforeEach(() => {
  vi.clearAllMocks();
  stub.gateway.mockReturnValue({ approve: stub.approve, generate: stub.generate });
  stub.rpc.mockImplementation(async (name: string) => {
    if (name === "sofia_reserve")
      return {
        data: {
          code: "reserved",
          model: "openai/gpt-6-luna",
          maxOutputTokens: 1024,
          prompt: "Sofia",
          retryMessage: null,
        },
      };
    if (name === "sofia_begin")
      return {
        data: { conversationId, history: [{ role: "user", content: "Planejar a semana" }] },
      };
    return { data: null };
  });
  stub.from.mockImplementation(() => {
    const builder = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
      limit: vi.fn(),
      update: vi.fn(),
      maybeSingle: vi.fn(),
    };
    for (const method of [builder.select, builder.eq, builder.order, builder.update])
      method.mockReturnValue(builder);
    builder.limit.mockResolvedValue({ data: [] });
    builder.maybeSingle.mockResolvedValue({ data: { id: requestId } });
    return builder;
  });
  stub.approve.mockResolvedValue({ approved: true, usage });
  stub.generate.mockImplementation(() => ({
    textStream: (async function* () {
      yield "Primeiro bloco.\n\n";
      yield "Segundo bloco.";
    })(),
    totalUsage: Promise.resolve(usage),
  }));
});

afterEach(() => vi.unstubAllEnvs());

describe("Sofia POST", () => {
  it.each([
    ["hml", "preview", GEMINI_FLASH_LITE],
    ["producao", "production", GEMINI_FLASH_LITE],
    ["hml", "production", "openai/gpt-6-luna"],
    ["producao", "preview", "openai/gpt-6-luna"],
  ])("seleciona o modelo para %s em %s", async (stage, vercelEnv, expected) => {
    vi.stubEnv("APP_STAGE", stage);
    vi.stubEnv("VERCEL_ENV", vercelEnv);
    vi.stubEnv("SOFIA_PREVIEW_MODEL", GEMINI_FLASH_LITE);
    vi.stubEnv("SOFIA_PRODUCTION_MODEL", GEMINI_FLASH_LITE);

    const response = await POST(request());
    expect(await response.text()).toContain('"status":"complete"');
    expect(stub.gateway).toHaveBeenCalledWith(expected);
    expect(stub.generate).toHaveBeenCalledWith(
      expected,
      expect.any(String),
      expect.any(Array),
      1024,
      expect.any(AbortSignal),
    );
  });


  it.each([
    ["Como falo com o suporte humano?", "Falar com a equipe"],
    ["Posso vender fotos ou cobrar assinatura?", "Ainda não é possível"],
    ["Como edito meu perfil e onde encontro as notificações?", "/notificacoes"],
    ["Como viro criadora?", "Iniciar verificação"],
  ])("modera e grava a orientação oficial para %s", async (question, expected) => {
    const response = await POST(request(undefined, question));
    const text = await response.text();
    expect(text).toContain(expected);
    expect(text).toContain('"status":"complete"');
    expect(stub.approve).toHaveBeenCalledTimes(1);
    expect(stub.generate).not.toHaveBeenCalled();
    expect(stub.from).toHaveBeenCalledWith("sofia_messages");
  });

  it("persists and streams only approved blocks, then records usage", async () => {
    const response = await POST(request());
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(events).toEqual([
      { type: "start", conversationId },
      { type: "text", delta: "Primeiro bloco.\n\n" },
      { type: "text", delta: "Segundo bloco." },
      { type: "end", status: "complete" },
    ]);
    expect(stub.approve).toHaveBeenCalledTimes(3);
    expect(stub.rpc).toHaveBeenLastCalledWith(
      "sofia_finish",
      expect.objectContaining({
        p_creator: "authenticated-creator",
        p_status: "complete",
        p_input_tokens: 80,
        p_output_tokens: 40,
      }),
    );
  });

  it("skips the provider for an existing id or exhausted quota", async () => {
    stub.rpc.mockResolvedValueOnce({
      data: { code: "existing", status: "complete", conversationId },
    });
    expect(await (await POST(request())).json()).toMatchObject({ code: "existing" });
    stub.rpc.mockResolvedValueOnce({ data: { code: "limit" } });
    expect((await POST(request())).status).toBe(429);
    expect(stub.approve).not.toHaveBeenCalled();
  });

  it("never writes a rejected input or releases a rejected output block", async () => {
    stub.approve.mockResolvedValueOnce({ approved: false, usage });
    expect(await (await POST(request())).text()).toContain('"status":"blocked"');
    expect(stub.rpc.mock.calls.some(([name]) => name === "sofia_begin")).toBe(false);
    stub.approve
      .mockResolvedValueOnce({ approved: true, usage })
      .mockResolvedValueOnce({ approved: false, usage });
    const text = await (await POST(request())).text();
    expect(text).toContain('"status":"blocked"');
    expect(text).not.toContain("Primeiro bloco");
  });

  it("records cancellation and leaves already released text persisted", async () => {
    const controller = new AbortController();
    stub.generate.mockImplementationOnce(
      (_model, _system, _messages, _tokens, signal: AbortSignal) => ({
        textStream: (async function* () {
          yield "Primeiro bloco.\n\n";
          if (signal.aborted) signal.throwIfAborted();
          await new Promise<void>((resolve) =>
            signal.addEventListener("abort", () => resolve(), { once: true }),
          );
          signal.throwIfAborted();
        })(),
        totalUsage: Promise.resolve(usage),
      }),
    );
    const response = await POST(request(controller.signal));
    const body = response.body!.getReader();
    const decoder = new TextDecoder();
    expect(decoder.decode((await body.read()).value)).toContain('"type":"start"');
    expect(decoder.decode((await body.read()).value)).toContain("Primeiro bloco");
    controller.abort();
    await stub.after.mock.calls[0]?.[0]();
    expect(stub.rpc).toHaveBeenLastCalledWith(
      "sofia_finish",
      expect.objectContaining({
        p_status: "cancelled",
        p_input_tokens: undefined,
        p_output_tokens: undefined,
      }),
    );
  });

  it("distinguishes a reported zero from an unknown total", () => {
    const tally = new TurnUsage();
    expect(tally.snapshot().p_input_tokens).toBe(0);
    tally.add("openai/gpt-6-luna", undefined);
    expect(tally.snapshot().p_input_tokens).toBeUndefined();
  });
});
