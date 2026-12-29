import { describe, expect, it } from "vitest";
import { sandboxMethods } from "../../scripts/sandbox-methods";
describe("Métodos de homologação", () => {
  it("usa apenas cartão", () => expect(sandboxMethods("card")).toEqual(["card"]));
  it("usa apenas Pix", () => expect(sandboxMethods("pix")).toEqual(["pix"]));
  it("combina sem repetir", () => expect(sandboxMethods("both")).toEqual(["pix", "card"]));
  it("recusa modo ausente ou desconhecido", () => {
    expect(() => sandboxMethods(undefined)).toThrow();
    expect(() => sandboxMethods("credit")).toThrow();
  });
});
