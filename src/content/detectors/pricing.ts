import type { Detector, DetectionEvidence, DetectorContext } from "@/types";
import { buildSelectorPath } from "@/lib/selector";

const FEE_KEYWORDS =
  /(service fee|convenience fee|handling fee|processing fee|booking fee|platform fee)/i;
const SCARCITY_PATTERN =
  /(only\s+\d+\s+(left|remaining|in stock)|\d+\s+people (are )?(viewing|looking|bought)|selling fast|almost gone|high demand)/i;
const INFLATED_DISCOUNT_PATTERN =
  /(\d{2,3})%\s*(off|discount)/i;

function findPreCheckedAddOns(root: Document | ShadowRoot): Element[] {
  const checkboxes = Array.from(
    root.querySelectorAll<HTMLInputElement>("input[type='checkbox']:checked")
  );

  return checkboxes.filter((cb) => {
    const label = findAssociatedLabelText(cb).toLowerCase();
    return (
      /(insurance|protection|warranty|donation|membership|subscribe|add-?on|premium support|priority)/i.test(
        label
      ) && !/(required|mandatory)/i.test(label)
    );
  });
}

function findAssociatedLabelText(input: HTMLInputElement): string {
  if (input.id) {
    const label = input.ownerDocument.querySelector(`label[for='${CSS.escape(input.id)}']`);
    if (label?.textContent) return label.textContent.trim();
  }
  const parentLabel = input.closest("label");
  if (parentLabel?.textContent) return parentLabel.textContent.trim();

  // sibling text fallback
  const parent = input.parentElement;
  return parent?.textContent?.trim().slice(0, 100) || "";
}

function findFeeMentions(root: Document | ShadowRoot): Element[] {
  const nodes = root.querySelectorAll<HTMLElement>(
    "small, span, div, td, li, p"
  );
  const matches: Element[] = [];

  nodes.forEach((el) => {
    if (el.children.length > 2) return; // prefer leaf-ish nodes
    const text = el.textContent || "";
    if (FEE_KEYWORDS.test(text) && text.length < 200) {
      matches.push(el);
    }
  });

  return matches.slice(0, 10);
}

function findScarcityText(root: Document | ShadowRoot): Element[] {
  const nodes = root.querySelectorAll<HTMLElement>("span, div, p, strong, b");
  const matches: Element[] = [];

  nodes.forEach((el) => {
    if (el.children.length > 1) return;
    const text = (el.textContent || "").trim();
    if (SCARCITY_PATTERN.test(text) && text.length < 120) {
      matches.push(el);
    }
  });

  return matches.slice(0, 10);
}

function findInflatedDiscounts(root: Document | ShadowRoot): Element[] {
  const nodes = root.querySelectorAll<HTMLElement>("span, div, p, strong, b");
  const matches: Element[] = [];

  nodes.forEach((el) => {
    if (el.children.length > 1) return;
    const text = (el.textContent || "").trim();
    const match = text.match(INFLATED_DISCOUNT_PATTERN);
    if (match && parseInt(match[1], 10) >= 70 && text.length < 80) {
      matches.push(el);
    }
  });

  return matches.slice(0, 10);
}

export const pricingDetector: Detector = {
  id: "structural-pricing",
  category: "hidden-pricing",
  source: "heuristic",

  run(ctx: DetectorContext): DetectionEvidence[] {
    const evidence: DetectionEvidence[] = [];
    const now = Date.now();

    for (const el of findPreCheckedAddOns(ctx.root)) {
      evidence.push({
        id: crypto.randomUUID(),
        domain: ctx.domain,
        url: ctx.url,
        category: "hidden-pricing",
        source: "heuristic",
        confidence: 0.8,
        snippet: findAssociatedLabelText(el as HTMLInputElement).slice(0, 140),
        selector: buildSelectorPath(el),
        explanation:
          "This add-on checkbox was already checked by default, silently adding cost unless the shopper notices and unchecks it.",
        timestamp: now,
      });
    }

    for (const el of findFeeMentions(ctx.root)) {
      evidence.push({
        id: crypto.randomUUID(),
        domain: ctx.domain,
        url: ctx.url,
        category: "hidden-pricing",
        source: "heuristic",
        confidence: 0.55,
        snippet: (el.textContent || "").trim().slice(0, 140),
        selector: buildSelectorPath(el),
        explanation:
          "Mentions an extra fee that's typically revealed late in checkout rather than in the advertised price — classic drip pricing.",
        timestamp: now,
      });
    }

    for (const el of findScarcityText(ctx.root)) {
      evidence.push({
        id: crypto.randomUUID(),
        domain: ctx.domain,
        url: ctx.url,
        category: "scarcity-fomo",
        source: "heuristic",
        confidence: 0.5,
        snippet: (el.textContent || "").trim().slice(0, 140),
        selector: buildSelectorPath(el),
        explanation:
          "Scarcity/FOMO language ('only X left', 'N people viewing') is often fabricated or randomized to pressure a faster purchase decision.",
        timestamp: now,
      });
    }

    for (const el of findInflatedDiscounts(ctx.root)) {
      evidence.push({
        id: crypto.randomUUID(),
        domain: ctx.domain,
        url: ctx.url,
        category: "hidden-pricing",
        source: "heuristic",
        confidence: 0.45,
        snippet: (el.textContent || "").trim().slice(0, 140),
        selector: buildSelectorPath(el),
        explanation:
          "Very large discount percentage (70%+) off a listed MRP — worth checking whether the 'original' price was ever real, a common inflated-anchor tactic.",
        timestamp: now,
      });
    }

    return evidence;
  },
};
