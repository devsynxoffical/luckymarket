/** Voice note transcription with Whisper on Groq. Optional: without GROQ_API_KEY the assistant asks the customer to type. */
import type { App } from "../context.js";

export async function transcribe(app: App, audio: Buffer, mime: string): Promise<string | null> {
  const { cfg } = app;
  if (!cfg.GROQ_API_KEY) return null;
  try {
    const ext = mime.includes("ogg") ? "ogg" : mime.includes("webm") ? "webm" : mime.includes("mp4") || mime.includes("m4a") ? "m4a" : mime.includes("wav") ? "wav" : "mp3";
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio)], { type: mime.split(";")[0] }), `voice.${ext}`);
    form.append("model", cfg.WHISPER_MODEL);
    form.append("response_format", "json");
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.GROQ_API_KEY}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      app.log.warn({ status: res.status }, "Voice note transcription failed");
      return null;
    }
    const data = (await res.json()) as { text?: string };
    return data.text?.trim() || null;
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "Voice note transcription failed");
    return null;
  }
}
