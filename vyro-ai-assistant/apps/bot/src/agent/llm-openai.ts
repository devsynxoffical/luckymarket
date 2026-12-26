/**
 * OpenAI-compatible chat completions backend.
 * Works with any free or local endpoint that speaks this protocol:
 * Groq free tier, OpenRouter free models or a local Ollama (AI_BASE_URL=http://localhost:11434/v1).
 */
import type { Config } from "@vyro/core";
import type { LlmBackend, LlmSession, LlmStep, LlmToolResult } from "./llm.js";

interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: unknown;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
}

interface ChatResponse {
  choices: { message: ChatMessage & { content: string | null }; finish_reason: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

function parseArgs(raw: string): unknown {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}

export function openAiCompatibleBackend(cfg: Config): LlmBackend {
  const base = (cfg.AI_BASE_URL ?? "").replace(/\/$/, "");
  const vision = /vision|llava|gpt-4o|gemini|llama-4|pixtral|qwen.*vl/i.test(cfg.AI_MODEL);

  async function chat(body: Record<string, unknown>): Promise<ChatResponse> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 600 * attempt));
      try {
        const res = await fetch(`${base}/chat/completions`, {
          method: "POST",
          headers: { "content-type": "application/json", ...(cfg.AI_API_KEY ? { authorization: `Bearer ${cfg.AI_API_KEY}` } : {}) },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(45_000),
        });
        if (res.status === 429 || res.status >= 500) {
          lastError = new Error(`AI endpoint answered ${res.status}`);
          continue;
        }
        if (!res.ok) throw new Error(`AI endpoint answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
        return (await res.json()) as ChatResponse;
      } catch (err) {
        lastError = err as Error;
        if (!/timeout|fetch failed|ECONN|answered (429|5)/i.test(lastError.message)) break;
      }
    }
    throw lastError ?? new Error("AI endpoint failed");
  }

  const userContent = (text: string, image?: { base64: string; mime: string } | null) =>
    image && vision ? [{ type: "text", text }, { type: "image_url", image_url: { url: `data:${image.mime};base64,${image.base64}` } }] : text;

  return {
    name: "openai-compatible",
    model: cfg.AI_MODEL,
    supportsVision: vision,

    createSession({ prompt, tools, history, maxTokens }): LlmSession {
      const messages: ChatMessage[] = [
        { role: "system", content: `${prompt.stable}\n\n${prompt.volatile}` },
        ...history.map((h) => ({ role: h.role, content: h.role === "user" ? userContent(h.text, h.image) : h.text })),
      ];
      const toolDefs = tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.jsonSchema } }));
      return {
        async next(results?: LlmToolResult[]): Promise<LlmStep> {
          for (const r of results ?? []) messages.push({ role: "tool", tool_call_id: r.id, content: r.content });
          const data = await chat({ model: cfg.AI_MODEL, messages, tools: toolDefs, tool_choice: "auto", max_tokens: maxTokens, temperature: 0.4 });
          const choice = data.choices?.[0];
          if (!choice) throw new Error("AI endpoint returned no choice");
          const msg = choice.message;
          messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: msg.tool_calls });
          const calls = (msg.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, input: parseArgs(c.function.arguments) }));
          const text = (msg.content ?? "").trim();
          return { text, calls, tokensIn: data.usage?.prompt_tokens ?? 0, tokensOut: data.usage?.completion_tokens ?? 0, abnormal: !calls.length && !text };
        },
      };
    },

    async complete({ system, prompt, maxTokens, image }) {
      const data = await chat({
        model: cfg.AI_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: userContent(prompt, image) },
        ],
        max_tokens: maxTokens ?? 400,
        temperature: 0.2,
      });
      return { text: (data.choices?.[0]?.message.content ?? "").trim(), tokensIn: data.usage?.prompt_tokens ?? 0, tokensOut: data.usage?.completion_tokens ?? 0 };
    },
  };
}
