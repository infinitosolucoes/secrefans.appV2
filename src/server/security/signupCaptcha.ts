import { createHmac } from "node:crypto";
import { createChallenge, randomInt, verifySolution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";

function keys(secret: string) {
  const key = (label: string) => createHmac("sha256", secret).update("signup-altcha-v1:" + label).digest("hex");
  return { hmacSignatureSecret: key("challenge"), hmacKeySignatureSecret: key("solution") };
}

export function signupChallenge(secret: string) {
  return createChallenge({
    algorithm: "PBKDF2/SHA-256",
    cost: 2000,
    counter: randomInt(1000, 3500),
    expiresAt: new Date(Date.now() + 600_000),
    deriveKey,
    ...keys(secret),
  });
}

export async function signupSignature(payload: FormDataEntryValue | null, secret: string) {
  if (typeof payload !== "string" || payload.length > 4096) return null;
  try {
    const { challenge, solution } = JSON.parse(Buffer.from(payload, "base64").toString("utf8"));
    if (!/^[0-9a-f]{64}$/.test(challenge.signature) || !challenge.parameters.keySignature ||
        challenge.parameters.algorithm !== "PBKDF2/SHA-256" || challenge.parameters.cost !== 2000) return null;
    const result = await verifySolution({ challenge, solution, deriveKey, ...keys(secret) });
    return result.verified ? String(challenge.signature) : null;
  } catch {
    return null;
  }
}
