
<p align="center">
  <img src="public/icons/icon128.png" alt="DarkGuard AI logo" width="128" height="128">
</p>

<h1 align="center">DarkGuard AI</h1>

<p align="center">
  <b>Real-time dark pattern detection for the open web — entirely on-device, zero data leaves your browser.</b>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#how-it-works">How It Works</a> •
  <a href="#installation">Installation</a> •
  <a href="#usage">Usage</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#roadmap">Roadmap</a>
</p>

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Manifest Version](https://img.shields.io/badge/Chrome%20MV3-compatible-brightgreen)](https://developer.chrome.com/docs/extensions/mv3/)
[![Powered by Transformers.js](https://img.shields.io/badge/Powered%20by-Transformers.js-blue)](https://github.com/xenova/transformers.js)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

<br>

## Overview

DarkGuard AI is a Chrome extension that detects and flags **dark patterns** — manipulative UI/UX tactics designed to trick users into making decisions they wouldn't otherwise make. From fake countdown timers and hidden fees to guilt-tripping decline buttons, the extension surfaces these practices in real time as you browse.

Every detection runs **entirely on-device** using a hybrid approach: structural heuristic scanners for known patterns and a zero-shot AI classifier for subtle or novel manipulations. No data ever leaves your machine.

<br>

## Features

| Feature | Description |
|---|---|
| **Fake Urgency Detection** | Identifies static or resetting countdown timers that create artificial pressure |
| **Hidden Pricing Detection** | Flags pre-checked add-ons, late-revealed fees, fake scarcity ("Only 2 left!"), and inflated discounts |
| **Confirmshaming Detection** | Catches guilt-tripping decline copy ("No thanks, I don't like saving money") using both regex and AI |
| **On-device AI** | Zero-shot classification catches forced continuity, false hierarchy, and subtle shaming that heuristics miss, with AIGenerated explanations for every finding |
| **Trust Scoring** | Per-domain grade (A+ to F) powered by a diminishing-returns weighting model across six dark pattern categories |
| **Click-to-Locate** | Each finding includes a stable CSS selector path — click to scroll and highlight the offending element on the page |
| **Persistent Evidence** | Detection history stored in IndexedDB, survives tab and browser restarts |
| **Privacy-first** | Zero server calls, zero telemetry, zero data collection. All inference runs locally via WASM |

<br>

## How It Works

```
┌──────────────────────────────────────────────────────────────┐
│                      Browser Tab                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Content Script (injected on every page)             │   │
│  │  ┌─────────────┐  ┌──────────────┐  ┌───────────┐  │   │
│  │  │ Countdown   │  │ Pricing      │  │ Confirm-  │  │   │
│  │  │ Detector    │  │ Detector     │  │ shaming   │  │   │
│  │  └──────┬──────┘  └──────┬───────┘  │ Detector  │  │   │
│  │         │                │          └─────┬─────┘  │   │
│  │         └────────────────┼────────────────┘        │   │
│  │                         │                          │   │
│  │                    ┌────▼─────┐                    │   │
│  │                    │   AI     │                    │   │
│  │                    │ Classifier│                   │   │
│  │                    └────┬─────┘                    │   │
│  │                         │                          │   │
│  │                    ┌────▼─────┐                    │   │
│  │                    │ Evidence │                    │   │
│  │                    │ Renderer │                    │   │
│  │                    └────┬─────┘                    │   │
│  └─────────────────────────┼──────────────────────────┘   │
│                            │                               │
│                     chrome.runtime.sendMessage             │
│                            │                               │
│  ┌─────────────────────────▼──────────────────────────┐   │
│  │  Background Service Worker                         │   │
│  │  ┌──────────┐  ┌──────────┐  ┌────────────────┐   │   │
│  │  │ IndexedDB│  │ Trust    │  │ Toolbar Badge  │   │   │
│  │  │ Storage  │  │ Scorer   │  │ Update         │   │   │
│  │  └──────────┘  └──────────┘  └────────────────┘   │   │
│  └────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
```

When you visit a page:
1. The **content script** runs three heuristic detectors in parallel against the DOM
2. Flagged elements get a red dashed outline + floating shield badge
3. Unresolved elements are passed to the **on-device AI classifier** for deeper analysis
4. All evidence is sent to the **background service worker** for persistence and scoring
5. The toolbar badge updates with the domain's trust grade
6. Click the extension icon to open the **popup** with full findings and click-to-locate

<br>

## Installation

### From Chrome Web Store (Recommended)

*Coming soon*

### Manual (Developer Mode)

```bash
# Clone the repository
git clone https://github.com/PREMRAJESH/DarkGaurd-AI.git
cd DarkGaurd-AI

# Install dependencies
npm install

# Build the extension
npm run build

# Load into Chrome
```
1. Open `chrome://extensions`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `dist/` directory

### Development Build

```bash
npm run dev
```

This starts a Vite dev server with HMR. The extension auto-reloads as you edit source files.

<br>

## Usage

### Browsing

Simply browse the web as usual. When DarkGuard AI detects a dark pattern, you'll see:

- **Red dashed outline** around the flagged element
- **Floating shield badge** with the confidence score
- **Tooltip** on hover explaining why it was flagged

### Popup

Click the extension toolbar icon to open the popup:

| Section | Content |
|---|---|
| Domain header | Current site name |
| Trust score | Large letter grade (A+ to F) with numeric score /100 |
| Category chips | Breakdown of detected pattern types |
| Findings list | Sorted by confidence, each with explanation and "Locate" button |

Click **Locate** on any finding to scroll to and highlight the element on the page.

Click **Clear findings for this site** to reset the domain's trust record.

<br>

## Architecture

```
src/
├── background/
│   └── index.ts              # Service worker — message routing, persistence, trust scoring
├── content/
│   ├── index.ts              # Content script orchestrator
│   ├── detectors/
│   │   ├── countdown.ts      # Fake countdown timer heuristic
│   │   ├── pricing.ts        # Drip pricing, scarcity, inflated discounts
│   │   ├── confirmshaming.ts # Regex-based shaming detection
│   │   └── aiDetector.ts     # AI-powered classification pass
│   ├── ai/
│   │   ├── classifier.ts     # Zero-shot classification pipeline (Transformers.js)
│   │   └── explainer.ts      # Text generation for explanations (Transformers.js)
│   └── ui/
│       ├── badge.ts          # Element highlighting + shield badge + tooltip
│       └── badge.css         # Styling for overlay elements
├── popup/
│   ├── popup.html            # Popup UI
│   ├── popup.ts              # Popup logic
│   └── popup.css             # Dark-themed popup styles
├── lib/
│   ├── db.ts                 # IndexedDB wrapper
│   ├── trustScore.ts         # Domain trust scoring algorithm
│   └── selector.ts           # CSS selector path builder
└── types/
    └── index.ts              # Shared TypeScript types
```

### Trust Scoring Model

Six dark pattern categories are weighted by severity:

| Category | Weight | Rationale |
|---|---|---|
| Forced continuity | 14 | Hard-to-cancel subscriptions cost users money directly |
| Hidden pricing | 12 | Drip pricing and pre-checked add-ons add unexpected charges |
| False hierarchy | 8 | Visually manipulates users toward harmful choices |
| Fake urgency | 7 | Creates artificial time pressure |
| Scarcity/FOMO | 6 | Fabricated demand signals |
| Confirmshaming | 5 | Guilt-tripping, but less directly harmful |

The scoring uses **diminishing returns** — the first instance of a pattern hurts the score more than the 10th. A page with many *distinct* pattern types scores worse than a page with many repetitions of a single type.

### AI Pipeline

- **Model:** `Xenova/distilbert-base-uncased-mnli` for zero-shot classification
- **Generator:** `Xenova/Qwen1.5-0.5B-Chat` for explanation generation
- **Runtime:** Transformers.js via WebAssembly (WASM)
- **Caching:** Models are downloaded once and cached in the browser's Cache API

<br>

## Testing

```bash
# Install Playwright browsers (first time only)
npm run test:install

# Run all tests
npm test

# Run tests with browser visible
npm run test:headed

# Interactive UI mode
npm run test:ui
```

The test suite covers:
- **Unit tests:** Trust scoring math, selector path builder
- **Detector tests:** DOM-based tests for countdown, pricing, and confirmshaming heuristics
- **Storage tests:** IndexedDB read/write/clear operations
- **Integration tests:** Full extension lifecycle with browser context

See the [`sandbox/`](./sandbox) directory for a manual test page with genuine vs. fake pattern examples.

<br>

## Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Application language |
| Chrome MV3 | Extension platform |
| Vite + CRXJS | Build toolchain |
| Transformers.js | On-device AI inference (WASM) |
| IndexedDB | Client-side persistence |
| Playwright | End-to-end and unit testing |

<br>

## Roadmap

- [x] Structural heuristic detectors (countdown, pricing, confirmshaming)
- [x] On-device AI classification
- [x] Trust scoring with diminishing returns
- [x] IndexedDB persistence
- [x] Playwright test suite
- [ ] Chrome Web Store publication
- [ ] Firefox MV3 / Safari port
- [ ] User feedback mechanism (false positive reporting)
- [ ] Expanded AI training for additional pattern types (bait-and-switch, roach motel)
- [ ] Notification system for high-risk domains
- [ ] Export / share findings
- [ ] i18n support for non-English pages

<br>

## Contributing

Contributions are welcome. Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-idea`)
3. Commit your changes (`git commit -m 'Add amazing idea'`)
4. Push to the branch (`git push origin feature/amazing-idea`)
5. Open a Pull Request

<br>

## Privacy

DarkGuard AI is built with privacy as a first principle:
- **All processing is on-device** — no server calls, no data transmission
- AI models run locally via WebAssembly
- No telemetry, no analytics, no cookies
- No user data is collected, stored, or transmitted outside your browser
- The only persistent storage is local IndexedDB, which you can clear at any time

<br>

## License

[MIT](LICENSE) 

