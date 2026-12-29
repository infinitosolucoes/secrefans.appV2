import { beforeEach, describe, expect, it, vi } from "vitest";
import { supportTopics } from "@/server/sofia/support-topics";
import { sendSupportMessageAction } from "@/features/support/actions";

const mocks = vi.hoisted(() => ({
  generate: vi.fn(),
  save: vi.fn(),
  send: vi.fn(),
  mark: vi.fn(),
}));
vi.mock("ai", () => ({ generateText: mocks.generate }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/launch", () => ({ PAID_FEATURES_ENABLED: false }));
vi.mock("@/server/auth/session", () => ({ requireUser: vi.fn(), requireStaffMfa: vi.fn() }));
vi.mock("@/server/monitoring", () => ({ reportError: vi.fn() }));
vi.mock("@/server/auth/supabase", () => ({
  createServiceSupabase: () => ({
    rpc: mocks.send,
    from: () => ({ update: () => ({ eq: () => ({ eq: () => ({ is: mocks.mark }) }) }) }),
  }),
  createServerSupabase: () => ({ rpc: mocks.save }),
}));
vi.mock("@/server/sofia/destiny", () => ({
  destinyProvider: () => () => "fake",
  destinyModel: async () => "fake",
}));

const id = "89537182-ac03-487c-9b73-921d951feb9f";
async function ask(body: string, human = false, recipient: string | null = null) {
  const form = new FormData();
  form.set("body", body);
  form.set("requestId", id);
  if (human) form.set("humanOnly", "on");
  return sendSupportMessageAction(recipient, null, form);
}
const response = (text: string) => ({ text, finishReason: "stop" });
const answer = "Abra o menu da conta e toque em Meu perfil.";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("DESTINY_AI_API_KEY", "fake");
  mocks.save.mockResolvedValue({ data: true, error: null });
  mocks.mark.mockResolvedValue({ error: null });
  mocks.send.mockResolvedValue({ data: true, error: null });
});
describe("Atendimento da Sofia", () => {
  it.each([
    ["Onde encontro novos criadores?", "explore"],
    ["Como criar uma conta?", "signup"],
    ["Como viro criadora?", "creator"],
    ["Onde encontro minhas conversas?", "messages"],
    ["Onde vejo as notificações?", "notifications"],
    ["Como salvar um rascunho?", "draft"],
    ["Como postar fotos?", "photos"],
    ["Não recebi o e-mail de confirmação", "confirmation"],
    ["Só consigo postar no grátis, ele trava para assinantes", "paid"],
    ["Como edito meu perfil?", "profile"],
  ])("reconhece %s", (q, topic) => expect(supportTopics(q, false)).toEqual([topic]));
  it("só envia fatos e perguntas públicas e revisa antes de responder", async () => {
    mocks.generate
      .mockResolvedValueOnce(response(answer))
      .mockResolvedValueOnce(response("APROVAR"));
    await ask("Sou Maria da Silva. Como edito meu perfil?");
    expect(mocks.save).toHaveBeenCalledBefore(mocks.generate);
    expect(mocks.generate).toHaveBeenCalledTimes(2);
    for (const [args] of mocks.generate.mock.calls) {
      expect(args.prompt).toContain("Meu perfil");
      expect(JSON.stringify(args)).not.toContain("Maria");
      expect(JSON.stringify(args)).not.toContain(id);
    }
    expect(mocks.send).toHaveBeenCalledWith("sofia_support_reply", {
      p_message: id,
      p_answer: expect.stringContaining(answer),
    });
  });
  it.each([
    "Qual é o prazo do meu recurso?",
    "Quero falar com uma pessoa sobre como postar fotos",
    "Quero reembolso de uma publicação paga",
    "Como criar uma conta? Como faço um acordo comercial?",
  ])("mantém na equipe: %s", async (q) => {
    await ask(q);
    expect(mocks.save).toHaveBeenCalledWith(
      "route_support_question",
      expect.objectContaining({ p_automatic: false }),
    );
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("respeita a opção humana, mensagens de atendentes e reenvios", async () => {
    await ask("Como editar o perfil?", true);
    expect(mocks.save).toHaveBeenCalledWith(
      "route_support_question",
      expect.objectContaining({ p_human_only: true, p_automatic: false }),
    );
    await ask("Como editar o perfil?", false, id);
    mocks.save.mockResolvedValueOnce({ data: false, error: null });
    await ask("Como editar o perfil?");
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("não fecha chamados se o modelo se abstém, reprova, falha ou trunca", async () => {
    mocks.generate
      .mockResolvedValueOnce(response("EQUIPE"))
      .mockResolvedValueOnce(response(answer))
      .mockResolvedValueOnce(response("EQUIPE"))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({ text: answer, finishReason: "length" });
    for (let i = 0; i < 4; i++)
      expect(await ask("Como editar meu perfil?")).toHaveProperty("nextId");
    expect(mocks.mark).toHaveBeenCalledTimes(4);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
