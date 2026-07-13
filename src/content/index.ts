import type {
  DetectionEvidence,
  Detector,
  DetectorContext,
  ExtensionMessage,
  ScanResultMessage,
} from "@/types";
import { countdownDetector } from "@/content/detectors/countdown";
import { pricingDetector } from "@/content/detectors/pricing";
import { confirmshamingDetector } from "@/content/detectors/confirmshaming";
import { createAiDetector } from "@/content/detectors/aiDetector";
import { attachFlagBadge } from "@/content/ui/badge";

const STRUCTURAL_DETECTORS: Detector[] = [
  countdownDetector,
  pricingDetector,
  confirmshamingDetector,
];

const SCAN_DEBOUNCE_MS = 1500;

function dedupeBySelector(evidence: DetectionEvidence[]): DetectionEvidence[] {
  const seen = new Map<string, DetectionEvidence>();
  for (const item of evidence) {
    const key = `${item.selector}::${item.category}`;
    const existing = seen.get(key);
    if (!existing || item.confidence > existing.confidence) {
      seen.set(key, item);
    }
  }
  return Array.from(seen.values());
}

function renderBadges(evidence: DetectionEvidence[]): void {
  for (const item of evidence) {
    try {
      const target = document.querySelector(item.selector);
      if (target && !target.classList.contains("dg-flagged-outline")) {
        attachFlagBadge(target, item);
      }
    } catch {
      // selector could theoretically be invalid on weird DOM structures —
      // skip rendering rather than crash the whole scan
    }
  }
}

async function runScan(ctx: DetectorContext): Promise<void> {
  const structuralResults = await Promise.all(
    STRUCTURAL_DETECTORS.map((detector) => detector.run(ctx))
  );
  const structuralEvidence = dedupeBySelector(structuralResults.flat());

  renderBadges(structuralEvidence);

  const flaggedSelectors = new Set(structuralEvidence.map((e) => e.selector));
  const aiDetector = createAiDetector(flaggedSelectors);
  const aiEvidence = await aiDetector.run(ctx);

  renderBadges(aiEvidence);

  const allEvidence = dedupeBySelector([...structuralEvidence, ...aiEvidence]);

  const message: ScanResultMessage = {
    type: "SCAN_RESULT",
    domain: ctx.domain,
    url: ctx.url,
    evidence: allEvidence,
  };

  chrome.runtime.sendMessage(message).catch(() => {
    // background worker may not be ready yet on very first install — safe
    // to ignore, the next mutation-triggered scan will retry
  });
}

function getContext(): DetectorContext {
  return {
    root: document,
    domain: window.location.hostname,
    url: window.location.href,
  };
}

function init(): void {
  const ctx = getContext();
  void runScan(ctx);

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  const observer = new MutationObserver(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void runScan(getContext());
    }, SCAN_DEBOUNCE_MS);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: false,
  });
}

function handleLocateRequest(selector: string): void {
  try {
    const target = document.querySelector(selector);
    if (!target) return;

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.classList.add("dg-flash-highlight");
    setTimeout(() => target.classList.remove("dg-flash-highlight"), 1600);
  } catch {
    // invalid selector on this reload — nothing to do
  }
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === "LOCATE_ELEMENT") {
    handleLocateRequest(message.selector);
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
