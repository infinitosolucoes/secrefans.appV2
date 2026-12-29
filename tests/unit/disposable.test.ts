import { signUpSchema, profileSchema } from "../../src/features/identity/schemas";
import { expect, it } from "vitest";
import { isDisposableEmail } from "../../src/features/identity/disposable";

it.each(["GuerrillaMailBlock.com", "sub.mailinator.com", "yopmail.com", "10minutemail.com"])(
  "rejects temporary mail at %s", (host) => expect(isDisposableEmail("test@" + host)).toBe(true),
);
it.each(["gmail.com", "outlook.com", "company-example-mailinator.com", "mailinator.com.example.org"])(
  "allows unrelated domains at %s", (host) => expect(isDisposableEmail("test@" + host)).toBe(false),
);

it("reserves support names during signup and profile edits", () => {
  for (const schema of [signUpSchema, profileSchema]) {
    expect(schema.shape.displayName.safeParse("Atendimento SecretFans").success).toBe(false);
    expect(schema.shape.handle.safeParse("suporte.secretfans").success).toBe(false);
    expect(schema.shape.displayName.safeParse("Marina Duarte").success).toBe(true);
  }
});