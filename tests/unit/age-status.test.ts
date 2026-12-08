import { describe, expect, it, vi } from "vitest";
import { readAudienceAgeStatus } from "@/features/age-gate/status";

function client(missingStatusError: string, flags: unknown, flagsError?: string) {
  const rpc = vi.fn(async (name: string) =>
    name === "audience_age_status"
      ? { data: null, error: { code: missingStatusError } }
      : { data: flags, error: flagsError ? { code: flagsError } : null },
  );
  return { rpc } as unknown as Parameters<typeof readAudienceAgeStatus>[0];
}

describe("compatibilidade de deploy da verificação de idade", () => {
  it("preserva o aviso anterior quando ainda não há função nem flag no banco", async () => {
    const oldDb = client("PGRST202", { creator_publishing: true });
    expect(await readAudienceAgeStatus(oldDb)).toBe("off");
    expect(oldDb.rpc).toHaveBeenCalledWith("get_feature_flags");
  });

  it.each([true, false])("mantém o acesso bloqueado se a flag %s já existe", async (enabled) => {
    expect(
      await readAudienceAgeStatus(
        client("PGRST202", {
          audience_age_verification: enabled,
        }),
      ),
    ).toBeNull();
  });

  it("mantém o acesso bloqueado se a consulta das flags falhar", async () => {
    expect(await readAudienceAgeStatus(client("PGRST202", null, "42501"))).toBeNull();
  });

  it("mantém o acesso bloqueado em outras falhas da função", async () => {
    const failed = client("42501", {});
    expect(await readAudienceAgeStatus(failed)).toBeNull();
    expect(failed.rpc).toHaveBeenCalledTimes(1);
  });
});
