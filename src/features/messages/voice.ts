export const VOICE_BUCKET = "chat-voice";
export const VOICE_LIMIT = 120;
export const SAMPLE_RATE = 16000;
export const MAX_VOICE_BYTES = 44 + VOICE_LIMIT * SAMPLE_RATE * 2;

export function voicePath(user: string, conversation: string, id: string) {
  return `${user}/${conversation}/${id}.wav`;
}

export function voiceTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// WAV PCM mono de 16 bits. O mesmo cabeçalho é validado no servidor.
function header(size: number) {
  const bytes = new Uint8Array(44);
  const view = new DataView(bytes.buffer);
  const encoder = new TextEncoder();
  bytes.set(encoder.encode("RIFF"));
  view.setUint32(4, size - 8, true);
  bytes.set(encoder.encode("WAVEfmt "), 8);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  bytes.set(encoder.encode("data"), 36);
  view.setUint32(40, size - 44, true);
  return bytes;
}

export function validVoice(bytes: Uint8Array) {
  return (
    bytes.length >= 44 + SAMPLE_RATE &&
    bytes.length <= MAX_VOICE_BYTES &&
    bytes.length % 2 === 0 &&
    header(bytes.length).every((value, i) => bytes[i] === value)
  );
}

export function encodeVoice(samples: Float32Array) {
  const length = Math.min(samples.length, VOICE_LIMIT * SAMPLE_RATE);
  const bytes = new Uint8Array(44 + length * 2);
  bytes.set(header(bytes.length));
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  return bytes;
}
