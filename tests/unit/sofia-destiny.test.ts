import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseModel, destinyModel } from "@/server/sofia/destiny";
import { createSofiaGateway, TurnUsage } from "@/server/sofia/gateway";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Destiny AI", () => {
  it("prefere Flash e ignora modelos desconhecidos", () => {
    expect(chooseModel(["claude-sonnet-4-6", "gemini-3-flash", "gemini-3.5-flash-low"])).toBe(
      "gemini-3.5-flash-low",
    );
    expect(() => chooseModel(["unknown"])).toThrow();
  });

  it("não consulta a Destiny sem chave", async () => {
    vi.stubEnv("DESTINY_AI_API_KEY", "");
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await destinyModel(new AbortController().signal)).toBeUndefined();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejeita autenticação inválida sem exibir o corpo da resposta", async () => {
    vi.stubEnv("DESTINY_AI_API_KEY", "fake");
    vi.stubEnv("DESTINY_AI_MODEL", "");
    vi.stubGlobal("fetch", async () => new Response("private", { status: 401 }));
    await expect(destinyModel(new AbortController().signal)).rejects.toThrow("catalog unavailable");
  });

  it("consulta o catálogo e usa o modelo selecionado sem redirecionar a chave", async () => {
    vi.stubEnv("DESTINY_AI_API_KEY", "fake");
    vi.stubEnv("DESTINY_AI_MODEL", "");
    const signal = new AbortController().signal;
    let calls = 0;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls++;
      const headers = new Headers(init.headers);
      expect(init.redirect).toBe("error");
      if (calls === 1) {
        expect(String(url)).toBe("https://api.destinyai.com.br/v1/models");
        expect(headers.get("authorization")).toBe("Bearer fake");
        return Response.json({ data: [{ id: "gemini-3-flash" }] });
      }
      expect(String(url)).toBe("https://api.destinyai.com.br/v1/messages");
      expect(headers.get("x-api-key")).toBe("fake");
      expect(JSON.parse(String(init.body)).stream).not.toBe(true);
      expect(JSON.parse(String(init.body)).model).toBe("gemini-3-flash");
      return Response.json({
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "gemini-3-flash",
        content: [
          {
            type: "text",
            text:
              calls === 2
                ? "ALLOW"
                : calls === 3
                  ? "BLOCK"
                  : calls === 4
                    ? "talvez"
                    : "Veja Explorar.",
          },
        ],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 4, output_tokens: 1 },
      });
    });
    const model = await destinyModel(signal);
    expect(model).toBe("gemini-3-flash");
    const client = createSofiaGateway(model);
    expect((await client.approve({ text: "oi" }, signal)).approved).toBe(true);
    expect((await client.approve({ text: "teste" }, signal)).approved).toBe(false);
    await expect(client.approve({ text: "teste" }, signal)).rejects.toThrow(
      "Invalid moderation response",
    );
    const answer = await client.generate(
      model!,
      "Ajude",
      [{ role: "user", content: "Onde?" }],
      1024,
      signal,
    );
    let text = "";
    for await (const part of answer.textStream) text += part;
    expect(text).toBe("Veja Explorar.");
    expect((await answer.totalUsage).outputTokens).toBe(1);
    expect(calls).toBe(5);
  });

  it("conta tokens da Destiny sem atribuir a tarifa de outro fornecedor", () => {
    const usage = new TurnUsage();
    usage.add("gemini-3-flash", { inputTokens: 4, outputTokens: 1 } as Parameters<
      TurnUsage["add"]
    >[1]);
    expect(usage.snapshot()).toEqual({ p_input_tokens: 4, p_output_tokens: 1, p_cost: undefined });
  });
});
