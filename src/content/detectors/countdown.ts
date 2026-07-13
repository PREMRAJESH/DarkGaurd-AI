import type { Detector, DetectionEvidence, DetectorContext } from "@/types";
import { buildSelectorPath } from "@/lib/selector";

const TIMER_TEXT_PATTERN =
  /(\d{1,2})\s*[:hH]\s*(\d{1,2})\s*[:mM]?\s*(\d{1,2})?/;
const URGENCY_WORDS =
  /(hurry|offer ends|sale ends|deal ends|ends in|ends soon|limited time|expires? (in|soon))/i;

interface CandidateTimer {
  el: Element;
  text: string;
}

function findCandidates(root: Document | ShadowRoot): CandidateTimer[] {
  const candidates: CandidateTimer[] = [];
  const nodes = root.querySelectorAll<HTMLElement>(
    "[class*='countdown' i], [class*='timer' i], [id*='countdown' i], [id*='timer' i], [data-countdown], [data-timer]"
  );

  nodes.forEach((el) => {
    const text = (el.textContent || "").trim();
    if (text && (TIMER_TEXT_PATTERN.test(text) || URGENCY_WORDS.test(text))) {
      candidates.push({ el, text });
    }
  });

  // Fallback sweep: any small element whose text looks like HH:MM:SS even
  // without a helpful class/id name.
  if (candidates.length === 0) {
    const all = root.querySelectorAll<HTMLElement>("span, div, p, strong");
    all.forEach((el) => {
      const text = (el.textContent || "").trim();
      if (
        text.length < 40 &&
        TIMER_TEXT_PATTERN.test(text) &&
        el.children.length <= 2
      ) {
        candidates.push({ el, text });
      }
    });
  }

  return candidates;
}

/**
 * Watches a candidate timer element across two animation frames + a short
 * delay to see whether the displayed value actually decreases. A "genuine"
 * countdown ticks down consistently; a fake one either stays static or
 * resets back to its starting value (common when it's keyed off session
 * load time rather than a real fixed deadline).
 */
function watchesForFakeTick(el: Element): Promise<"static" | "genuine" | "suspicious"> {
  return new Promise((resolve) => {
    const first = (el.textContent || "").trim();

    setTimeout(() => {
      const second = (el.textContent || "").trim();

      if (first === second) {
        resolve("static");
        return;
      }

      // crude numeric comparison: pull first number group from each reading
      const firstNum = parseInt(first.replace(/\D/g, "").slice(0, 4) || "0", 10);
      const secondNum = parseInt(
        second.replace(/\D/g, "").slice(0, 4) || "0",
        10
      );

      if (secondNum >= firstNum) {
        // ticking up or resetting instead of counting down -> suspicious
        resolve("suspicious");
      } else {
        resolve("genuine");
      }
    }, 1200);
  });
}

export const countdownDetector: Detector = {
  id: "structural-countdown",
  category: "fake-urgency",
  source: "heuristic",

  async run(ctx: DetectorContext): Promise<DetectionEvidence[]> {
    const candidates = findCandidates(ctx.root);
    const evidence: DetectionEvidence[] = [];

    for (const candidate of candidates.slice(0, 15)) {
      const verdict = await watchesForFakeTick(candidate.el);
      if (verdict === "genuine") continue;

      const confidence = verdict === "static" ? 0.6 : 0.85;
      const reason =
        verdict === "static"
          ? "Timer displayed no change over 1.2s — likely a static graphic dressed up as a live countdown."
          : "Timer value increased or reset instead of counting down — classic sign of a fake urgency timer that restarts every page load.";

      evidence.push({
        id: crypto.randomUUID(),
        domain: ctx.domain,
        url: ctx.url,
        category: "fake-urgency",
        source: "heuristic",
        confidence,
        snippet: candidate.text.slice(0, 140),
        selector: buildSelectorPath(candidate.el),
        explanation: reason,
        timestamp: Date.now(),
      });
    }

    return evidence;
  },
};
