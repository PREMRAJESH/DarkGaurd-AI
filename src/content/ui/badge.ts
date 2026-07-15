import type { DetectionEvidence } from "@/types";

const CATEGORY_LABELS: Record<DetectionEvidence["category"], string> = {
  "fake-urgency": "Fake Urgency",
  "hidden-pricing": "Hidden Pricing",
  confirmshaming: "Confirmshaming",
  "forced-continuity": "Forced Continuity",
  "false-hierarchy": "False Hierarchy",
  "scarcity-fomo": "Scarcity / FOMO",
};

function positionBadge(badge: HTMLElement, target: Element): void {
  const rect = target.getBoundingClientRect();
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;

  badge.style.top = `${rect.top + scrollY - 9}px`;
  badge.style.left = `${rect.right + scrollX - 9}px`;
}

export function attachFlagBadge(
  target: Element,
  evidence: DetectionEvidence
): void {
  target.classList.add("dg-flagged-outline");

  const badge = document.createElement("div");
  badge.className = "dg-badge";
  badge.textContent = "!";
  badge.setAttribute("data-dg-id", evidence.id);

  const tooltip = document.createElement("div");
  tooltip.className = "dg-tooltip";
  tooltip.innerHTML = `
    <span class="dg-tooltip-category">${CATEGORY_LABELS[evidence.category]}</span>
    <span>${escapeHtml(evidence.explanation)}</span>
    <span class="dg-tooltip-source">${evidence.source === "ai" ? "🤖 AI-detected" : "⚙️ Rule-detected"} · ${Math.round(evidence.confidence * 100)}% confidence</span>
  `;

  document.body.appendChild(badge);
  document.body.appendChild(tooltip);

  const reposition = () => {
    positionBadge(badge, target);
    const badgeRect = badge.getBoundingClientRect();
    tooltip.style.top = `${badgeRect.bottom + window.scrollY + 6}px`;
    tooltip.style.left = `${Math.max(8, badgeRect.left + window.scrollX - 120)}px`;
  };

  reposition();
  window.addEventListener("scroll", reposition, { passive: true });
  window.addEventListener("resize", reposition, { passive: true });

  badge.addEventListener("mouseenter", () => {
    tooltip.classList.add("dg-tooltip-visible");
  });
  badge.addEventListener("mouseleave", () => {
    tooltip.classList.remove("dg-tooltip-visible");
  });
  badge.addEventListener("click", () => {
    target.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function escapeHtml(str: string): string {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
