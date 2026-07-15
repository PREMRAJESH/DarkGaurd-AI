import {
  env,
  pipeline,
  type TextGenerationPipeline,
} from "@xenova/transformers";
import type { DarkPatternCategory } from "@/types";

env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;

let generatorPromise: Promise<TextGenerationPipeline> | null = null;

function getGenerator(): Promise<TextGenerationPipeline> {
  if (!generatorPromise) {
    generatorPromise = pipeline("text-generation", "Xenova/Qwen1.5-0.5B-Chat");
  }
  return generatorPromise;
}

const CATEGORY_CONTEXT: Record<DarkPatternCategory, string> = {
  "fake-urgency": "a countdown timer or urgency message that may be fake",
  "hidden-pricing": "a pricing element that may hide extra costs",
  confirmshaming: "text that guilt-trips the user for declining an offer",
  "forced-continuity": "text related to a hard-to-cancel subscription",
  "false-hierarchy": "an unevenly emphasized accept/decline choice",
  "scarcity-fomo": "a scarcity or FOMO-inducing claim",
};

/**
 * Falls back to a canned explanation if the generator fails to load or
 * times out — the extension should never block on the LLM.
 */
function fallbackExplanation(category: DarkPatternCategory): string {
  const context = CATEGORY_CONTEXT[category];
  return `Flagged as ${context}. On-device explanation unavailable right now, but the structural signal was strong enough to surface this.`;
}

export async function explainSnippet(
  snippet: string,
  category: DarkPatternCategory,
  timeoutMs = 6000
): Promise<string> {
  const prompt = [
    {
      role: "system",
      content:
        "You explain dark patterns on websites in one short, plain-English sentence for a non-technical shopper. Be specific to the text given. No hedging, no disclaimers, max 30 words.",
    },
    {
      role: "user",
      content: `Category: ${CATEGORY_CONTEXT[category]}\nPage text: "${snippet.slice(0, 200)}"\nExplain why this is manipulative in one sentence.`,
    },
  ];

  try {
    const generator = await Promise.race([
      getGenerator(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("model-load-timeout")), timeoutMs)
      ),
    ]);

    const output = await generator(prompt, {
      max_new_tokens: 60,
      temperature: 0.3,
      do_sample: false,
    });

    // Transformers.js' chat-mode output typing is a loose union across
    // pipeline configurations; normalize defensively at runtime rather
    // than fight the type system for what is ultimately untyped JSON.
    const result = (Array.isArray(output) ? output[0] : output) as unknown as {
      generated_text?: string | { role: string; content: string }[];
    };

    const generatedText = result?.generated_text;
    const text = Array.isArray(generatedText)
      ? (generatedText.at(-1)?.content ?? "")
      : (generatedText ?? "");

    const cleaned = String(text).trim();
    return cleaned.length > 5 ? cleaned : fallbackExplanation(category);
  } catch {
    return fallbackExplanation(category);
  }
}
