import type { Detector, DetectionEvidence, DetectorContext } from "@/types";
import { buildSelectorPath } from "@/lib/selector";
import { classifySnippet } from "@/content/ai/classifier";
import { explainSnippet } from "@/content/ai/explainer";

const MAX_CANDIDATES = 25;
const MIN_TEXT_LENGTH = 10;
const MAX_TEXT_LENGTH = 300;

/**
 * Gathers short, leaf-level text elements that are plausible carriers of
 * manipulative copy — labels, small print, checkbox captions, decline
 * links, modal body text. Deliberately excludes long article/body copy to
 * keep the AI pass cheap and focused.
 */
function collectCandidates(
  root: Document | ShadowRoot,
  alreadyFlaggedSelectors: Set<string>
): Element[] {
  const nodes = root.querySelectorAll<HTMLElement>(
    "label, small, a, button, [role='button'], span, p, li"
  );

  const candidates: Element[] = [];

  for (const el of nodes) {
    if (candidates.length >= MAX_CANDIDATES) break;
    if (el.children.length > 1) continue;

    const text = (el.textContent || "").trim();
    if (text.length < MIN_TEXT_LENGTH || text.length > MAX_TEXT_LENGTH) continue;

    const selector = buildSelectorPath(el);
    if (alreadyFlaggedSelectors.has(selector)) continue;

    candidates.push(el);
  }

  return candidates;
}

export function createAiDetector(
  alreadyFlaggedSelectors: Set<string>
): Detector {
  return {
    id: "ai-zero-shot",
    category: "confirmshaming", // placeholder; actual category set per-finding
    source: "ai",

    async run(ctx: DetectorContext): Promise<DetectionEvidence[]> {
      const candidates = collectCandidates(ctx.root, alreadyFlaggedSelectors);
      const evidence: DetectionEvidence[] = [];

      for (const el of candidates) {
        const text = (el.textContent || "").trim();
        const result = await classifySnippet(text);
        if (!result) continue;

        const explanation = await explainSnippet(text, result.category);

        evidence.push({
          id: crypto.randomUUID(),
          domain: ctx.domain,
          url: ctx.url,
          category: result.category,
          source: "ai",
          confidence: result.confidence,
          snippet: text.slice(0, 140),
          selector: buildSelectorPath(el),
          explanation,
          timestamp: Date.now(),
        });
      }

      return evidence;
    },
  };
}
