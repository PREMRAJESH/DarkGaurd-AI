import type {
  DarkPatternCategory,
  DetectionEvidence,
  DomainTrustRecord,
  TrustGrade,
} from "@/types";

/**
 * Not all categories are equally deceptive. Forced continuity (hard-to-cancel
 * subscriptions) and hidden pricing directly cost users money, so they weigh
 * heavier than a merely annoying confirmshaming prompt.
 */
const CATEGORY_WEIGHTS: Record<DarkPatternCategory, number> = {
  "forced-continuity": 14,
  "hidden-pricing": 12,
  "false-hierarchy": 8,
  "fake-urgency": 7,
  "scarcity-fomo": 6,
  confirmshaming: 5,
};

const EMPTY_CATEGORY_COUNTS: Record<DarkPatternCategory, number> = {
  "fake-urgency": 0,
  "hidden-pricing": 0,
  confirmshaming: 0,
  "forced-continuity": 0,
  "false-hierarchy": 0,
  "scarcity-fomo": 0,
};

export function gradeFromScore(score: number): TrustGrade {
  if (score >= 97) return "A+";
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 55) return "C";
  if (score >= 35) return "D";
  return "F";
}

/**
 * Diminishing-returns penalty: the 1st instance of a pattern hurts more than
 * the 10th, so a page riddled with the same repeated pattern doesn't get
 * scored disproportionately worse than a page with several distinct patterns.
 */
function penaltyForCount(weight: number, count: number): number {
  let penalty = 0;
  for (let i = 0; i < count; i += 1) {
    penalty += weight / Math.sqrt(i + 1);
  }
  return penalty;
}

export function computeTrustRecord(
  domain: string,
  evidence: DetectionEvidence[]
): DomainTrustRecord {
  const categoryCounts: Record<DarkPatternCategory, number> = {
    ...EMPTY_CATEGORY_COUNTS,
  };

  for (const item of evidence) {
    categoryCounts[item.category] += 1;
  }

  let totalPenalty = 0;
  for (const [category, count] of Object.entries(categoryCounts) as [
    DarkPatternCategory,
    number,
  ][]) {
    if (count === 0) continue;
    totalPenalty += penaltyForCount(CATEGORY_WEIGHTS[category], count);
  }

  const score = Math.max(0, Math.round(100 - totalPenalty));

  return {
    domain,
    score,
    grade: gradeFromScore(score),
    totalFindings: evidence.length,
    categoryCounts,
    lastScannedAt: Date.now(),
  };
}
