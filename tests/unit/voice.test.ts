import { it, expect } from "vitest";
import {
  voiceTime,
  encodeVoice,
  validVoice,
  MAX_VOICE_BYTES,
  SAMPLE_RATE,
} from "@/features/messages/voice";

it("gera áudio WAV válido e limita a mensagem a dois minutos", () => {
  const audio = encodeVoice(new Float32Array(SAMPLE_RATE * 121));
  expect(audio.length).toBe(MAX_VOICE_BYTES);
  expect(validVoice(audio)).toBe(true);
  expect(voiceTime(120)).toBe("2:00");
  expect(voiceTime(7)).toBe("0:07");
});

it("recusa cabeçalhos adulterados, gravações vazias, curtas ou grandes demais", () => {
  const audio = encodeVoice(new Float32Array(SAMPLE_RATE));
  expect(validVoice(audio)).toBe(true);
  expect(validVoice(audio.slice(1))).toBe(false);
  audio[20] = 3;
  expect(validVoice(audio)).toBe(false);
  expect(validVoice(encodeVoice(new Float32Array(300)))).toBe(false);
  expect(validVoice(new Uint8Array(MAX_VOICE_BYTES + 2))).toBe(false);
});
