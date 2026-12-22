import { expect, it } from "vitest";
import { solveChallenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import { signupChallenge, signupSignature } from "../../src/server/security/signupCaptcha";

it("accepts a solved challenge only with its original signature and key", async () => {
  const challenge = await signupChallenge("test");
  const solution = await solveChallenge({ challenge, deriveKey });
  const payload = Buffer.from(JSON.stringify({ challenge, solution })).toString("base64");
  expect(await signupSignature(payload, "test")).toBe(challenge.signature);
  expect(await signupSignature(payload, "other")).toBeNull();
  expect(await signupSignature(null, "test")).toBeNull();
  expect(await signupSignature("invalid", "test")).toBeNull();
}, 15000);
