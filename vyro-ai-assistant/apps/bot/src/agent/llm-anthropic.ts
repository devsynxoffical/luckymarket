/** Anthropic Claude backend. The stable part of the system prompt is cached (prompt caching). */
import Anthropic from "@anthropic-ai/sdk";
import type { Config } from "@vyro/core";
import type { LlmBackend, LlmSession, LlmStep, LlmToolResult } from "./llm.js";

type ImageMedia = "image/jpeg" | "image/png" | "image/gif" | "image/webp";
const imageMedia = (mime: string): ImageMedia => (["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mime) ? (mime as ImageMedia) : "image/jpeg");

export function anthropicBackend(cfg: Config): LlmBackend {
  const client = new Anthropic({ apiKey: cfg.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 45_000 });

  const usage = (u: Anthropic.Usage) => ({
    // Cached tokens count as input for the cost view.
    tokensIn: u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0),
    tokensOut: u.output_tokens,
  });

  return {
    name: "anthropic",
    model: cfg.AI_MODEL,
    supportsVision: true,

    createSession({ prompt, tools, history, maxTokens }): LlmSession {
      const system: Anthropic.TextBlockParam[] = [
        { type: "text", text: prompt.stable, cache_control: { type: "ephemeral" } },
        { type: "text", text: prompt.volatile },
      ];
      const toolDefs: Anthropic.Tool[] = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.jsonSchema as Anthropic.Tool.InputSchema }));
      // The tool list is stable too: one breakpoint on the last tool caches tools together with the stable system block.
      if (toolDefs.length) toolDefs[toolDefs.length - 1].cache_control = { type: "ephemeral" };
      const messages: Anthropic.MessageParam[] = history.map((h) => ({
        role: h.role,
        content: h.image
          ? [
              { type: "image" as const, source: { type: "base64" as const, media_type: imageMedia(h.image.mime), data: h.image.base64 } },
              { type: "text" as const, text: h.text },
            ]
          : h.text,
      }));

      return {
        async next(results?: LlmToolResult[]): Promise<LlmStep> {
          if (results?.length) {
            messages.push({ role: "user", content: results.map((r) => ({ type: "tool_result" as const, tool_use_id: r.id, content: r.content, is_error: r.isError })) });
          }
          // Room for the visible reply plus the model's own reasoning.
          const response = await client.messages.create({ model: cfg.AI_MODEL, max_tokens: Math.max(maxTokens, 512) + 2048, system, tools: toolDefs, messages });
          messages.push({ role: "assistant", content: response.content });
          const text = response.content
            .filter((b): b is Anthropic.TextBlock => b.type === "text")
            .map((b) => b.text)
            .join("\n")
            .trim();
          const isToolStop = response.stop_reason === "tool_use";
          const calls = isToolStop ? response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input })) : [];
          return { text, calls, ...usage(response.usage), abnormal: !isToolStop && response.stop_reason !== "end_turn" && !text };
        },
      };
    },

    async complete({ system, prompt, fast, maxTokens, image }) {
      const response = await client.messages.create({
        model: fast ? cfg.AI_MODEL_FAST : cfg.AI_MODEL,
        max_tokens: (maxTokens ?? 400) + 1024,
        system,
        messages: [
          {
            role: "user",
            content: image
              ? [
                  { type: "image", source: { type: "base64", media_type: imageMedia(image.mime), data: image.base64 } },
                  { type: "text", text: prompt },
                ]
              : prompt,
          },
        ],
      });
      const text = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      return { text, ...usage(response.usage) };
    },
  };
}
