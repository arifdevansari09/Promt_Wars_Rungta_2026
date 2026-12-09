# PreFlight AI

**PreFlight AI** audits any public GitHub repository in under 30 seconds across six engineering dimensions (**Code Quality**, **Security**, **Efficiency**, **Testing**, **Accessibility**, and **Docs & Submission Readiness**), combining deterministic static analysis with structured **Gemini API** code review.

## Problem

Developers and hackathon participants often submit repositories with avoidable issues: leaked API keys, missing tests, missing accessibility attributes, bloated assets, or multiple branches that fail automated submission checks. PreFlight AI catches those issues before submission and gives actionable, agent-ready fix prompts.

## Features

- **Six-Dimension Quality Scorecard**: Weighted 0–100 score and letter grade (`A`–`F`), with automatic N/A renormalization when a repo has no UI files.
- **Deterministic Static Analyzers**: 30+ rules across `secrets`, `dangerousApis`, `structure`, `efficiency`, `testing`, `a11y`, and `readiness` with automatic secret masking (`AKIA****`).
- **Gemini AI Review**: Structured JSON output (`@google/genai`) with `gemini-2.5-flash` primary, `gemini-2.5-flash-lite` fallback on 429/503, prompt-injection delimiters, and anti-hallucination file verification.
- **Actionable Fix Prompts**: Every finding includes file/line evidence, explanation, fix hint, and a one-click copyable AI agent prompt.
- **AI Test Suggestions**: Generates starter unit tests for the weakest source files.
- **Submission Readiness Checklist**: Verifies public visibility, single branch, size under 10 MB, `.git` URL format, README, and LICENSE.
- **Monochrome Accessible UI**: Strictly black, grey, and white (dark default + light theme), keyboard-navigable tabs, focus-trapped drawer, `aria-live` progress updates, local history with score delta, and JSON/Markdown export.

## Architecture

```
Browser (Next.js App Router, React)
   │  POST /api/analyze { repoUrl }  (SSE progress + result stream)
   ▼
Next.js Route Handler (Node.js)
   ├─ 1. Validate URL (zod, https://github.com only) + IP rate limit + SHA cache
   ├─ 2. Ingest GitHub metadata, branches, tree, and prioritized raw files (max 30 / 300 KB)
   ├─ 3. Run 7 pure static analyzers
   ├─ 4. Run Gemini structured review (with fallback & file-existence check)
   ├─ 5. Blend scores (60% static + 40% AI) & generate fix prompts
   └─ 6. Stream Report JSON to client
```

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   - `GEMINI_API_KEY`: API key from Google AI Studio (required for AI review; static analysis still works if omitted).
   - `GEMINI_MODEL`: Defaults to `gemini-2.5-flash`.
   - `GITHUB_TOKEN`: Optional personal access token to raise GitHub REST API limits from 60 to 5,000 req/hr.
3. Run locally:
   ```bash
   npm run dev
   ```

## Deployment

Ships as a single Next.js app — the UI and the `POST /api/analyze` endpoint deploy together (Vercel turns the route into a Node.js serverless function).

1. Import this repository at `vercel.com/new` (framework auto-detects as Next.js; keep the default root directory).
2. Add the variables from `.env.example` under **Project → Settings → Environment Variables** for Production and Preview.
3. Deploy, then verify by analyzing a public repository.

The analyze route declares `runtime = 'nodejs'` and `maxDuration = 60`; the free Hobby tier supports that function budget.

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run lint` — Run ESLint (`next/core-web-vitals`)
- `npm run typecheck` — Run TypeScript strict typecheck (`tsc --noEmit`)
- `npm test` — Run Vitest unit, integration, component, and `vitest-axe` accessibility tests

## Scoring Model

- **Static Score**: Starts at 100 per dimension and deducts penalties per finding (`critical`: 25, `high`: 15, `medium`: 7, `low`: 3, `info`: 0), capped at 3 occurrences per rule ID.
- **Blended Dimension Score**: `round(0.6 * staticScore + 0.4 * aiScore)` (falls back to `staticScore` when AI review is unavailable).
- **Overall Score**: Weighted mean — Security (25%), Code Quality (20%), Testing (20%), Efficiency (15%), Accessibility (10%), Docs & Readiness (10%). If Accessibility is N/A, weights renormalize across active dimensions.

## Limitations

- Public GitHub repositories only (private repositories require OAuth).
- Static rules target JavaScript, TypeScript, Python, HTML, and CSS; other languages are skipped.
- Analyzes up to 30 prioritized files (max 100 KB per file, 300 KB total).

## Decisions

- **Monochrome Design System**: Applied the exact Stitch project (`9826748127692723468`) black/grey/white palette (`#0A0A0A`, `#121212`, `#1A1A1A`, `#FAFAFA` dark; `#FFFFFF`, `#F7F7F7`, `#EFEFEF`, `#0A0A0A` light), collapsible 240px/64px sidebar + mobile bottom bar, 3x2 dimension grid + score ring, underline tabs, right-side detail drawer, and SVG geometric shape + text labels for all severity badges.
- **No Database**: Uses an in-memory LRU cache (`owner/repo@sha`, 15-minute TTL) and sliding-window per-IP rate limiter on the server, plus `localStorage` for client history.
- **Rollup WASM Override**: Aliased `rollup` to `@rollup/wasm-node` in `package.json` so Vitest runs cleanly in environments where native `.node` addons are restricted, while remaining compatible with Linux CI.
