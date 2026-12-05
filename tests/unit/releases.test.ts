import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const requireStaffMfa = vi.fn(async () => ({ id: "admin" }));
const revalidatePath = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/server/auth/session", () => ({ requireStaffMfa }));
vi.mock("@/server/auth/supabase", () => ({ createServerSupabase: async () => ({ rpc }) }));

const { compareVersions, parseItems, releaseFormSchema } =
  await import("@/features/releases/schemas");
const { deleteReleaseDraftAction, saveReleaseAction } = await import("@/features/releases/actions");

describe("parseItems", () => {
  it("uma novidade por linha, sem vazias nem marcadores de lista", () => {
    expect(parseItems("- Feed novo\r\n\n  * Chat melhor  \n• Extrato\nSem marcador")).toEqual([
      "Feed novo",
      "Chat melhor",
      "Extrato",
      "Sem marcador",
    ]);
    expect(parseItems("  \n\n")).toEqual([]);
  });

  it("não come hífen dentro da frase", () => {
    expect(parseItems("Pix - agora com QR")).toEqual(["Pix - agora com QR"]);
  });
});

describe("compareVersions", () => {
  it("compara numericamente, não como texto", () => {
    expect(compareVersions("1.10.0", "1.2.0")).toBeGreaterThan(0);
    expect(compareVersions("2.0.0", "10.0.0")).toBeLessThan(0);
    expect(compareVersions("1.2.3", "1.2.3")).toBe(0);
  });
});

describe("releaseFormSchema", () => {
  const ok = {
    version: "1.2.0",
    title: "Novo extrato",
    items: ["a"],
    publish: false,
    reason: "motivo ok",
  };
  it("aceita o básico e recusa versão fora do formato", () => {
    expect(releaseFormSchema.safeParse(ok).success).toBe(true);
    for (const version of ["1.2", "v1.2.0", "1.2.0-beta", "1.2.3.4", ""])
      expect(releaseFormSchema.safeParse({ ...ok, version }).success).toBe(false);
  });
  it("limita itens, tamanho e motivo", () => {
    expect(releaseFormSchema.safeParse({ ...ok, items: Array(31).fill("x") }).success).toBe(false);
    expect(releaseFormSchema.safeParse({ ...ok, items: ["x".repeat(301)] }).success).toBe(false);
    expect(releaseFormSchema.safeParse({ ...ok, reason: "oi" }).success).toBe(false);
    expect(releaseFormSchema.safeParse({ ...ok, title: "ab" }).success).toBe(false);
  });
});

describe("ações do admin", () => {
  const form = (o: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(o)) fd.set(k, v);
    return fd;
  };
  beforeEach(() => {
    rpc.mockReset();
    requireStaffMfa.mockClear();
    revalidatePath.mockClear();
  });

  it("exige settings.manage com MFA e chama a RPC com os itens separados", async () => {
    rpc.mockResolvedValue({ data: "id", error: null });
    const r = await saveReleaseAction(
      null,
      form({
        version: "1.2.0",
        title: "Novo extrato",
        items: "- a\n- b",
        publish: "on",
        reason: "publicando",
      }),
    );
    expect(requireStaffMfa).toHaveBeenCalledWith("settings.manage");
    expect(rpc).toHaveBeenCalledWith("save_app_release", {
      p_id: null,
      p_version: "1.2.0",
      p_title: "Novo extrato",
      p_items: ["a", "b"],
      p_publish: true,
      p_reason: "publicando",
    });
    expect(r.ok).toBe(true);
    expect(revalidatePath).toHaveBeenCalledWith("/novidades");
  });

  it("dados inválidos não chegam ao banco", async () => {
    const r = await saveReleaseAction(
      null,
      form({ version: "x", title: "Título", items: "a", reason: "motivo ok" }),
    );
    expect(r.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("traduz versão duplicada, acesso negado e mensagens do banco", async () => {
    const send = () =>
      saveReleaseAction(
        null,
        form({ version: "1.2.0", title: "Novo extrato", items: "a", reason: "motivo ok" }),
      );
    rpc.mockResolvedValueOnce({ error: { code: "23505" } });
    expect((await send()).message).toBe("Já existe uma versão com esse número.");
    rpc.mockResolvedValueOnce({ error: { code: "42501" } });
    expect((await send()).message).toBe("Acesso negado.");
    rpc.mockResolvedValueOnce({
      error: { code: "22023", message: "a versão publicada não muda de número" },
    });
    expect((await send()).message).toBe("a versão publicada não muda de número");
    rpc.mockResolvedValueOnce({ error: { code: "XX000", message: "detalhe interno" } });
    expect((await send()).message).toBe("Não foi possível salvar.");
  });

  it("exclusão de rascunho valida id e motivo", async () => {
    expect((await deleteReleaseDraftAction(null, form({ id: "x", reason: "motivo ok" }))).ok).toBe(
      false,
    );
    expect(
      (
        await deleteReleaseDraftAction(
          null,
          form({ id: "11111111-1111-4111-8111-111111111111", reason: "oi" }),
        )
      ).ok,
    ).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ error: null });
    const r = await deleteReleaseDraftAction(
      null,
      form({ id: "11111111-1111-4111-8111-111111111111", reason: "limpando rascunho" }),
    );
    expect(r.ok).toBe(true);
    expect(rpc).toHaveBeenCalledWith("delete_app_release_draft", {
      p_id: "11111111-1111-4111-8111-111111111111",
      p_reason: "limpando rascunho",
    });
  });
});
