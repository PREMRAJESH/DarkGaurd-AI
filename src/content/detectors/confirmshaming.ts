import type { Detector, DetectionEvidence, DetectorContext } from "@/types";
import { buildSelectorPath } from "@/lib/selector";

/**
 * Confirmshaming guilt-trips the user for declining, e.g. "No thanks, I
 * don't like saving money." These regexes match the self-deprecating /
 * shaming framing common in decline-link copy, not a positive statement.
 */
const CONFIRMSHAME_PATTERNS = [
  /no,?\s*i (don'?t|do not) want to (save|win|get|improve)/i,
  /no,?\s*i (prefer|like) (paying full price|to overpay|missing out)/i,
  /i'?d rather (pay full price|miss out|not save money|stay (average|unproductive|behind))/i,
  /no thanks,?\s*i (don'?t|do not) (care|want)/i,
  /skip (this|the) (offer|deal|discount).{0,20}(anyway|for now)?$/i,
];

function findDeclineLinks(root: Document | ShadowRoot): Element[] {
  const clickable = root.querySelectorAll<HTMLElement>(
    "a, button, [role='button'], span[onclick], div[onclick]"
  );
  const matches: Element[] = [];

  clickable.forEach((el) => {
    const text = (el.textContent || "").trim();
    if (!text || text.length > 160) return;

    for (const pattern of CONFIRMSHAME_PATTERNS) {
      if (pattern.test(text)) {
        matches.push(el);
        break;
      }
    }
  });

  return matches;
}

export const confirmshamingDetector: Detector = {
  id: "structural-confirmshaming",
  category: "confirmshaming",
  source: "heuristic",

  run(ctx: DetectorContext): DetectionEvidence[] {
    const matches = findDeclineLinks(ctx.root);

    return matches.map((el) => ({
      id: crypto.randomUUID(),
      domain: ctx.domain,
      url: ctx.url,
      category: "confirmshaming",
      source: "heuristic",
      confidence: 0.75,
      snippet: (el.textContent || "").trim().slice(0, 140),
      selector: buildSelectorPath(el),
      explanation:
        "This decline option uses guilt-tripping language to shame the user out of opting out, rather than a neutral 'No thanks'.",
      timestamp: Date.now(),
    }));
  },
};
