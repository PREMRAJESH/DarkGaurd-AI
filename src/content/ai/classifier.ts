import {
  env,
  pipeline,
  type ZeroShotClassificationPipeline,
} from "@xenova/transformers";

// Force everything to run locally in-browser via WASM — no calls to the HF
// hub inference API, no server round-trip. Models are fetched once and
// cached by the browser's Cache Storage on first use.
env.allowRemoteModels = true;
env.allowLocalModels = false;
env.useBrowserCache = true;

const LABELS = [
  "confirmshaming — guilt-tripping the user for declining an offer",
  "forced continuity — making it hard to cancel a subscription or free trial",
  "false hierarchy — visually hiding or de-emphasizing the reject/decline option",
  "neutral or normal website copy",
] as const;

type ZeroShotLabel = (typeof LABELS)[number];

const LABEL_TO_CATEGORY: Record<
  Exclude<ZeroShotLabel, "neutral or normal website copy">,
  "confirmshaming" | "forced-continuity" | "false-hierarchy"
> = {
  "confirmshaming — guilt-tripping the user for declining an offer":
    "confirmshaming",
  "forced continuity — making it hard to cancel a subscription or free trial":
    "forced-continuity",
  "false hierarchy — visually hiding or de-emphasizing the reject/decline option":
    "false-hierarchy",
};

let classifierPromise: Promise<ZeroShotClassificationPipeline> | null = null;

function getClassifier(): Promise<ZeroShotClassificationPipeline> {
  if (!classifierPromise) {
    classifierPromise = pipeline(
      "zero-shot-classification",
      "Xenova/distilbert-base-uncased-mnli"
    );
  }
  return classifierPromise;
}

export interface ClassificationResult {
  category: "confirmshaming" | "forced-continuity" | "false-hierarchy";
  confidence: number;
}

/**
 * Runs zero-shot classification on a short snippet of page text. Returns
 * null when the top label is "neutral" or confidence is too low to act on.
 */
export async function classifySnippet(
  text: string
): Promise<ClassificationResult | null> {
  const trimmed = text.trim();
  if (trimmed.length < 8 || trimmed.length > 400) return null;

  const classifier = await getClassifier();
  const rawOutput = await classifier(trimmed, LABELS as unknown as string[]);

  // classifier() is typed to return a single result OR an array, even
  // though we only ever pass one string — narrow it here.
  const output = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput;

  const topLabel = output.labels[0] as ZeroShotLabel;
  const topScore = output.scores[0] as number;

  if (topLabel === "neutral or normal website copy" || topScore < 0.55) {
    return null;
  }

  return {
    category: LABEL_TO_CATEGORY[topLabel],
    confidence: topScore,
  };
}

export async function warmUpClassifier(): Promise<void> {
  await getClassifier();
}
