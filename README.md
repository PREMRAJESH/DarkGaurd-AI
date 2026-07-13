# DarkGuard AI

A Chrome Extension (Manifest V3) that detects and flags **dark patterns** on
websites in real time — entirely on-device, no server calls, no data leaves
your browser.

## Detection approach

**1. Structural Heuristics** — rule-based DOM scanners for:
- Fake countdown timers (static, or that reset instead of ticking down)
- Hidden/drip pricing (pre-checked add-ons, late-revealed fees, inflated
  "% off" discounts, scarcity/FOMO copy)
- Confirmshaming (guilt-tripping decline-link wording)

**2. On-device AI** (via [Transformers.js](https://github.com/xenova/transformers.js), WASM, no server):
- Zero-shot classifier (`Xenova/distilbert-base-uncased-mnli`) to catch
  confirmshaming, forced continuity, and false-hierarchy copy that the
  regex heuristics miss
- Text generator (`Xenova/Qwen1.5-0.5B-Chat`) to produce a plain-English
  explanation for each AI-flagged finding

Flagged elements get a red dashed outline plus a floating shield badge with
a hover tooltip. Evidence persists in IndexedDB (in the background service
worker), and the popup shows a per-domain trust score (A+ to F) with
click-to-locate for every finding.

## Project structure

```
darkguard-ai/
├── manifest.json              # MV3 manifest
├── vite.config.ts             # CRXJS build config
├── src/
│   ├── background/
│   │   └── index.ts           # service worker: persistence, scoring, routing
│   ├── content/
│   │   ├── index.ts           # orchestrator: runs detectors, renders badges
│   │   ├── detectors/
│   │   │   ├── countdown.ts        # fake timer heuristic
│   │   │   ├── pricing.ts          # hidden pricing / scarcity heuristic
│   │   │   ├── confirmshaming.ts   # decline-link wording heuristic
│   │   │   └── aiDetector.ts       # on-device AI pass
│   │   ├── ai/
│   │   │   ├── classifier.ts       # zero-shot classification pipeline
│   │   │   └── explainer.ts        # text-generation explanation pipeline
│   │   └── ui/
│   │       ├── badge.ts            # outline + badge + tooltip rendering
│   │       └── badge.css
│   ├── popup/
│   │   ├── popup.html         # trust score + findings UI
│   │   ├── popup.ts
│   │   └── popup.css
│   ├── lib/
│   │   ├── db.ts              # IndexedDB wrapper
│   │   ├── trustScore.ts      # A+–F scoring logic
│   │   └── selector.ts        # click-to-locate CSS selector builder
│   └── types/
│       └── index.ts           # shared types
├── sandbox/
│   ├── index.html             # genuine vs. fake test cases per detector
│   └── sandbox.ts
└── public/icons/               # extension icons (16/32/48/128)
```

## Setup

```bash
npm install
npm run build      # type-checks, then bundles to dist/
```

## Load into Chrome

1. `npm run build`
2. Open `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** → select the `dist/` folder

## Test the detectors

Open `dist/sandbox.html` (or run `npm run dev` and visit the sandbox route)
in a tab with the extension loaded. Each section has a genuine and a fake
version of the same pattern side by side — only the "fake" cases should get
flagged.

## Notes

- All AI inference runs locally via WASM; the first classification/
  generation call downloads the model once and caches it in the browser —
  after that, everything is fully offline.
- The trust score uses diminishing-returns weighting per category, so a
  page with 10 repeats of one pattern isn't scored dramatically worse than
  a page with several distinct pattern types.
