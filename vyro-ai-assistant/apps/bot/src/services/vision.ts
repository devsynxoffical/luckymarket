/** Short description of a customer photo, so "do you have something like this?" can be answered. Needs an LLM provider with vision. */
import { getBackend } from "../agent/agent.js";
import type { App } from "../context.js";

export async function describeImage(app: App, image: Buffer, mime: string): Promise<string | null> {
  const backend = await getBackend(app);
  if (!backend?.supportsVision) return null;
  try {
    const { text } = await backend.complete({
      system: "You describe product photos for a jewellery, flowers and gifts store. Answer in English only.",
      prompt:
        "Describe the main item in this photo in one short line a shop search can use: type of item (bracelet, ring, necklace, flowers, other), colour, material, style. If it is not a product, say what it shows in five words.",
      image: { base64: image.toString("base64"), mime },
      fast: true,
      maxTokens: 80,
    });
    return text || null;
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "Image description failed");
    return null;
  }
}
