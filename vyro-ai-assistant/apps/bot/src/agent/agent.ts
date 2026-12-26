/** Picks the AI provider from the configuration and keeps the built-in engine as the safety net. */
import type { App } from "../context.js";
import { LlmAgent, type LlmBackend, type LlmImage } from "./llm.js";
import { LocalEngine } from "./local/engine.js";
import type { AgentResult, AgentTurn } from "./types.js";

let backend: LlmBackend | null | undefined;

/** The LLM backend, or null when the built-in engine is in use. Loaded lazily so no SDK is touched without a key. */
export async function getBackend(app: App): Promise<LlmBackend | null> {
  if (backend !== undefined) return backend;
  const { cfg } = app;
  if (cfg.aiProvider === "anthropic") backend = (await import("./llm-anthropic.js")).anthropicBackend(cfg);
  else if (cfg.aiProvider === "openai-compatible") backend = (await import("./llm-openai.js")).openAiCompatibleBackend(cfg);
  else backend = null;
  return backend;
}

export function resetBackend(): void {
  backend = undefined;
}

const local = new LocalEngine();

/**
 * Runs one agent turn. With an LLM provider configured the LLM answers,
 * and when it fails (network, quota, bad output) the built-in engine answers instead of an error.
 */
export async function runAgent(turn: AgentTurn, image?: LlmImage | null): Promise<AgentResult & { provider: string }> {
  const llm = await getBackend(turn.app);
  if (llm) {
    const snapshot = structuredClone(turn.state);
    try {
      const result = await new LlmAgent(llm).run(turn, image);
      return { ...result, provider: llm.name };
    } catch (err) {
      turn.app.log.warn({ err: (err as Error).message, provider: llm.name }, "LLM provider failed, the built-in engine answers this turn");
      Object.assign(turn.state, snapshot);
    }
  }
  const result = await local.run(turn);
  return { ...result, provider: "local" };
}
