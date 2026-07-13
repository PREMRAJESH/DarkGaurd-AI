import type {
  DarkPatternCategory,
  DetectionEvidence,
  DomainTrustRecord,
  ExtensionMessage,
} from "@/types";

const CATEGORY_LABELS: Record<DarkPatternCategory, string> = {
  "fake-urgency": "Fake Urgency",
  "hidden-pricing": "Hidden Pricing",
  confirmshaming: "Confirmshaming",
  "forced-continuity": "Forced Continuity",
  "false-hierarchy": "False Hierarchy",
  "scarcity-fomo": "Scarcity / FOMO",
};

async function getActiveTabDomain(): Promise<{ domain: string; tabId: number } | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !tab.id) return null;

  try {
    const url = new URL(tab.url);
    return { domain: url.hostname, tabId: tab.id };
  } catch {
    return null;
  }
}

function sendMessage<T = unknown>(message: ExtensionMessage): Promise<T> {
  return chrome.runtime.sendMessage(message);
}

function gradeClass(grade: string): string {
  return `grade-${grade[0].toLowerCase()}`;
}

function renderScore(record: DomainTrustRecord): void {
  const gradeEl = document.getElementById("grade-value")!;
  const scoreEl = document.getElementById("score-value")!;
  const countEl = document.getElementById("findings-count")!;

  gradeEl.textContent = record.grade;
  gradeEl.className = `dg-grade ${gradeClass(record.grade)}`;
  scoreEl.textContent = String(record.score);
  countEl.textContent =
    record.totalFindings === 0
      ? "No dark patterns found"
      : `${record.totalFindings} pattern${record.totalFindings === 1 ? "" : "s"} flagged`;
}

function renderBreakdown(record: DomainTrustRecord): void {
  const container = document.getElementById("breakdown")!;
  container.innerHTML = "";

  const entries = Object.entries(record.categoryCounts) as [
    DarkPatternCategory,
    number,
  ][];

  for (const [category, count] of entries) {
    if (count === 0) continue;
    const chip = document.createElement("span");
    chip.className = "dg-chip";
    chip.innerHTML = `${CATEGORY_LABELS[category]}<span class="dg-chip-count">${count}</span>`;
    container.appendChild(chip);
  }
}

function renderEvidenceList(evidence: DetectionEvidence[], tabId: number): void {
  const list = document.getElementById("evidence-list")!;
  const emptyState = document.getElementById("empty-state")!;

  list.querySelectorAll(".dg-evidence-item").forEach((el) => el.remove());

  if (evidence.length === 0) {
    emptyState.style.display = "block";
    return;
  }
  emptyState.style.display = "none";

  const sorted = [...evidence].sort((a, b) => b.confidence - a.confidence);

  for (const item of sorted) {
    const el = document.createElement("div");
    el.className = "dg-evidence-item";
    el.innerHTML = `
      <div class="dg-evidence-category">${CATEGORY_LABELS[item.category]}</div>
      <div class="dg-evidence-snippet">${escapeHtml(item.snippet)}</div>
      <div class="dg-evidence-meta">${item.source === "ai" ? "🤖 AI" : "⚙️ Rule"} · ${Math.round(item.confidence * 100)}% confidence · click to locate</div>
    `;
    el.addEventListener("click", () => {
      chrome.tabs.sendMessage(tabId, {
        type: "LOCATE_ELEMENT",
        evidenceId: item.id,
        selector: item.selector,
      });
      window.close();
    });
    list.appendChild(el);
  }
}

function escapeHtml(str: string): string {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function init(): Promise<void> {
  const active = await getActiveTabDomain();
  const domainLabel = document.getElementById("domain-label")!;

  if (!active) {
    domainLabel.textContent = "Not a scannable page";
    return;
  }

  domainLabel.textContent = active.domain;

  const [scoreResponse, evidenceResponse] = await Promise.all([
    sendMessage<{ ok: boolean; trust: DomainTrustRecord }>({
      type: "GET_TRUST_SCORE",
      domain: active.domain,
    }),
    sendMessage<{ ok: boolean; evidence: DetectionEvidence[] }>({
      type: "GET_EVIDENCE",
      domain: active.domain,
    }),
  ]);

  if (scoreResponse?.trust) {
    renderScore(scoreResponse.trust);
    renderBreakdown(scoreResponse.trust);
  }

  if (evidenceResponse?.evidence) {
    renderEvidenceList(evidenceResponse.evidence, active.tabId);
  }

  document.getElementById("clear-btn")!.addEventListener("click", async () => {
    await sendMessage({ type: "CLEAR_DOMAIN", domain: active.domain });
    window.location.reload();
  });
}

void init();
