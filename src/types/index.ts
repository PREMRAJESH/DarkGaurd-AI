/**
 * Shared type definitions for DarkGuard AI.
 * Kept in one place so content/background/popup never drift out of sync.
 */

export type DarkPatternCategory =
  | "fake-urgency" // fake/reset countdown timers, static "ends soon" text
  | "hidden-pricing" // drip pricing, pre-checked add-ons, inflated MRP discounts
  | "confirmshaming" // manipulative opt-out copy ("No, I don't want to save money")
  | "forced-continuity" // auto-renew / hard-to-cancel subscription language
  | "false-hierarchy" // visually de-emphasized "reject/decline" option
  | "scarcity-fomo"; // "only 2 left!", fabricated stock/viewer counts

export type DetectionSource = "heuristic" | "ai";

export interface DetectionEvidence {
  id: string; // uuid, stable per finding
  domain: string;
  url: string;
  category: DarkPatternCategory;
  source: DetectionSource;
  confidence: number; // 0-1
  snippet: string; // the offending text/markup, trimmed
  selector: string; // CSS selector path used for click-to-locate
  explanation: string; // human-readable "why this was flagged"
  timestamp: number;
}

export interface DomainTrustRecord {
  domain: string;
  score: number; // 0-100
  grade: TrustGrade;
  totalFindings: number;
  categoryCounts: Record<DarkPatternCategory, number>;
  lastScannedAt: number;
}

export type TrustGrade = "A+" | "A" | "B" | "C" | "D" | "F";

export interface ScanResultMessage {
  type: "SCAN_RESULT";
  domain: string;
  url: string;
  evidence: DetectionEvidence[];
}

export interface GetTrustScoreMessage {
  type: "GET_TRUST_SCORE";
  domain: string;
}

export interface GetEvidenceMessage {
  type: "GET_EVIDENCE";
  domain: string;
}

export interface LocateElementMessage {
  type: "LOCATE_ELEMENT";
  evidenceId: string;
  selector: string;
}

export interface ClearDomainMessage {
  type: "CLEAR_DOMAIN";
  domain: string;
}

export type ExtensionMessage =
  | ScanResultMessage
  | GetTrustScoreMessage
  | GetEvidenceMessage
  | LocateElementMessage
  | ClearDomainMessage;

export interface DetectorContext {
  root: Document | ShadowRoot;
  domain: string;
  url: string;
}

export interface Detector {
  id: string;
  category: DarkPatternCategory;
  source: DetectionSource;
  run: (ctx: DetectorContext) => Promise<DetectionEvidence[]> | DetectionEvidence[];
}
