# PreFlight AI

**Audit any public GitHub repository before you submit it.**

PreFlight AI scores a repository across six engineering dimensions in a single pass — combining 44 deterministic static-analysis rules with a structured Gemini code review — then hands back evidence-backed findings and copy-ready fix prompts. Built for hackathon teams who find out about leaked keys, missing tests, and failed submission checks _after_ the deadline.

[![CI](https://github.com/arifdevansari09/Promt_Wars_Rungta_2026/actions/workflows/ci.yml/badge.svg)](https://github.com/arifdevansari09/Promt_Wars_Rungta_2026/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tests](https://img.shields.io/badge/tests-123%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

|                         |                                                                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Dimensions scored**   | 6 — Security, Code Quality, Testing, Efficiency, Accessibility, Docs & Readiness                                           |
| **Deterministic rules** | 44 across 7 analyzers                                                                                                      |
| **Output**              | 0–100 score, letter grade, findings with file/line evidence, fix prompts, test suggestions                                 |
| **Runtime**             | Next.js on Node.js, SSE-streamed progress, 60s function budget                                                             |
| **Quality gates**       | 123 tests with enforced coverage thresholds (90% lines), strict TypeScript, ESLint, Prettier, axe checks, CI on every push |

---

## The Problem

Hackathon submissions fail for boring, predictable reasons:

- An API key committed in `.env.example` or a stray config file
- No tests, or tests that never run in CI
- Accessibility attributes missing on interactive UI
- Multiple branches, oversized assets, or a broken README at submission time
- A reviewer (human or automated) opening the repo and finding nothing to verify quality against

Teams discover these issues minutes before the deadline, when there is no time left to fix them.

## The Solution

Point PreFlight AI at a repository URL. In one streamed request it:

1. **Ingests** metadata, branches, the file tree, and up to 30 prioritized source files
2. **Runs 44 deterministic rules** — no LLM, no randomness, fully reproducible
3. **Asks Gemini for a structured review** of the same files, with prompt-injection delimiters and a file-existence check so it cannot cite files that do not exist
4. **Blends both signals** into six dimension scores with an explicit weighting model
5. **Returns actionable findings** — every issue carries file, line, severity, explanation, fix hint, and a one-click copyable prompt for an AI agent

The result is a scorecard you can act on, not a vague "looks good" review.

---

## How It Works

```
Browser (Next.js App Router, React 18)
   │  POST /api/analyze  { repoUrl }        SSE: progress events + final report
   ▼
Next.js Route Handler (Node.js runtime)
   ├─ 1. Validate URL (zod, https://github.com only) → per-IP rate limit → SHA cache lookup
   ├─ 2. Ingest GitHub metadata, branches, tree, prioritized raw files (≤30 files / 300 KB)
   ├─ 3. Run 7 pure static analyzers (44 rules, zero side effects)
   ├─ 4. Run Gemini structured review (gemini-2.5-flash, flash-lite fallback on 429/503)
   ├─ 5. Blend scores (60% static + 40% AI) and generate fix prompts
   └─ 6. Stream the report to the client
```

Progress is streamed with Server-Sent Events, so the UI shows each phase live instead of a spinner. Identical `owner/repo@sha` requests are served from an in-memory cache for 15 minutes, and each IP is limited to 6 analyses per 10 minutes.

## What It Checks

| Dimension        | Weight | Examples of what is analyzed                                                                  |
| ---------------- | ------ | --------------------------------------------------------------------------------------------- |
| Security         | 25%    | Hardcoded credentials, dangerous APIs (`eval`, `innerHTML`, `exec`), secret masking in output |
| Code Quality     | 20%    | Structure, dead files, debug leftovers, oversized sources                                     |
| Testing          | 20%    | Test presence and coverage signals, test-to-source ratio                                      |
| Efficiency       | 15%    | Bloated dependencies, large assets, inefficient patterns                                      |
| Accessibility    | 10%    | Missing alt text, labels, ARIA attributes, contrast-sensitive markup (N/A for non-UI repos)   |
| Docs & Readiness | 10%    | README, LICENSE, branch hygiene, repo size, public visibility, URL format                     |

Accessibility is skipped automatically when a repository has no UI files, and the remaining weights renormalize so scores stay comparable.

## Features

**Scorecard**

- Six weighted dimension scores, an overall 0–100 score, and an A–F letter grade
- Deterministic static score with penalties per severity (`critical` 25, `high` 15, `medium` 7, `low` 3, `info` 0), capped at 3 occurrences per rule
- Blended score: `round(0.6 * static + 0.4 * ai)`, with graceful fallback to static-only when the AI review is unavailable

**Findings that are actually actionable**

- Every finding has file, line, severity, explanation, and fix hint
- One-click copyable "agent prompt" per finding, ready to paste into any coding assistant
- Starter unit-test suggestions for the weakest source files
- Evidence drawer with keyboard navigation and focus trapping

**Submission readiness**

- Explicit checklist: public visibility, single branch, repository size, `.git` URL format, README, LICENSE
- JSON and Markdown export for submission forms
- Local run history with score deltas across analyses

**Engineering discipline**

- Layered defense against prompt injection: delimited untrusted content, strict JSON schema validation (zod), and file-existence verification before any AI-sourced finding is displayed
- Secrets are masked before they ever reach the client (`AKIA****`) — the tool that finds leaked keys does not become one
- Rate limiting, request size caps (2 KB body), and input validation at the boundary
- CodeQL static analysis and Dependabot updates; responses carry HSTS, COOP/CORP, and a strict CSP with `X-Powered-By` disabled

**UI**

- Monochrome design system — black, grey, and white with a dark default and a light theme
- Collapsible sidebar with a mobile bottom bar, 3×2 dimension grid, score ring, underline tabs, and a right-side detail drawer
- Keyboard navigable throughout, `aria-live` progress announcements, and axe-verified contrast
- Severity is never communicated by color alone: every badge pairs an SVG shape and a text label

## Scoring Model

1. **Static score per dimension** — starts at 100, deducts per finding, capped per rule
2. **Blended dimension score** — `round(0.6 * static + 0.4 * ai)`; applies only when AI review succeeds
3. **Overall score** — weighted mean: Security 25%, Code Quality 20%, Testing 20%, Efficiency 15%, Accessibility 10%, Docs & Readiness 10%
4. **Letter grade** — A–F mapping on the overall score; N/A dimensions renormalize the weights

## Tech Stack

| Layer      | Choice                              | Why                                                                                                           |
| ---------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 14 (App Router)             | UI and API in one deployable unit; route handlers give a real Node runtime                                    |
| Language   | TypeScript 5 (strict)               | Schemas and analyzer contracts are shared between server and client                                           |
| Validation | zod                                 | Request validation and AI-output parsing from a single schema source                                          |
| AI         | `@google/genai`, Gemini 2.5 Flash   | Structured JSON output with a cheaper `flash-lite` fallback on 429/503                                        |
| Styling    | Tailwind CSS 3                      | Design tokens for the monochrome system and dark/light theming                                                |
| Testing    | Vitest, Testing Library, vitest-axe | Unit, integration, component, and automated accessibility coverage                                            |
| CI         | GitHub Actions                      | Prettier, ESLint, typecheck, coverage, tests, and production build on every push and PR, plus CodeQL analysis |

## Project Structure

```
src/
  app/
    layout.tsx            Root layout, metadata, skip link, theme bootstrap
    page.tsx              Application shell: input, progress, history, report views
    api/analyze/route.ts  SSE audit pipeline (validate -> ingest -> analyze -> score -> stream)
  components/             Presentational UI: scorecard, dimension grid, findings drawer,
                          progress steps, readiness checklist, nav, theme toggle
  lib/
    analyzers/            7 deterministic analyzers (44 rules) as pure functions
    gemini.ts             Structured AI review with flash-lite fallback on 429/503
    github.ts             Repository ingestion: metadata, tree, prioritized source files
    scoring.ts            Static/AI blending, weighted overall score, letter grade
    schemas.ts            zod contracts shared by the route handler and the client
    http.ts, sse.ts       Transport helpers: body caps, client IP, SSE framing and parsing
    cache.ts, rateLimit.ts, history.ts, markdown.ts, select.ts, url.ts, prompts.ts
tests/                    123 Vitest tests across 14 suites (unit, integration, UI, axe)
.github/workflows/        ci.yml (format, lint, typecheck, coverage, build), codeql.yml
```

## Engineering Improvements in 0.1.0

- **Security** — strict CSP, HSTS, COOP/CORP, `X-Powered-By` disabled, 2 KB body cap, zod validation at the boundary, per-IP rate limiting, secret masking in output, prompt-injection delimiters plus file-existence checks on AI findings
- **Supply chain** — CodeQL static analysis on every push/PR and a weekly schedule; Dependabot for npm (grouped dev dependencies) and GitHub Actions
- **Reliability** — deterministic analyzers never depend on the LLM; AI review degrades gracefully to a static-only score with a surfaced warning
- **Test depth** — 123 tests across 14 suites, including a dedicated coverage suite that asserts every rule's id, severity, and evidence, plus keyboard/axe checks on interactive components
- **Maintainability** — strict TypeScript with unused-code checks, modular transport (`http.ts`, `sse.ts`), reusable view components (`AppNav`, `ReportHeader`, `OverviewPanel`), and TSDoc across the source tree
- **CI discipline** — Prettier, ESLint, `tsc --noEmit`, enforced coverage thresholds, and a production build gate every push; coverage report uploaded as a build artifact

## Quality Gates

Every push runs the same pipeline locally and in CI:

```bash
npm run format:check   # Prettier
npm run lint           # ESLint (next/core-web-vitals)
npm run typecheck      # tsc --noEmit, strict mode with unused-code checks
npm run test:coverage  # 123 tests across 14 suites, coverage thresholds enforced
npm run build          # production build
```

Coverage spans URL parsing, GitHub ingestion, every analyzer, scoring math, cache and rate limiting, schema validation, the AI response path, and UI accessibility with axe.

## Getting Started

```bash
git clone https://github.com/arifdevansari09/Promt_Wars_Rungta_2026.git
cd Promt_Wars_Rungta_2026
npm install
cp .env.example .env.local
npm run dev
```

Configure `.env.local`:

| Variable         | Required      | Purpose                                                                                                    |
| ---------------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY` | For AI review | Google AI Studio key. Static analysis still works without it.                                              |
| `GEMINI_MODEL`   | No            | Defaults to `gemini-2.5-flash`.                                                                            |
| `GITHUB_TOKEN`   | No            | Fine-grained PAT with public repo read access; raises the GitHub API limit from 60 to 5,000 requests/hour. |

Open `http://localhost:3000`, paste any public GitHub URL, and run an audit.

## Deployment

The app ships as one Next.js unit — the UI and the `POST /api/analyze` route deploy together.

1. Import the repository at `vercel.com/new` (framework auto-detects as Next.js; keep the default root directory)
2. Add the variables from `.env.example` under **Project → Settings → Environment Variables** for Production and Preview
3. Deploy, then analyze a public repository to verify

The analyze route declares `runtime = 'nodejs'` with `maxDuration = 60`, which fits the Vercel Hobby tier's function budget.

## Design Decisions

- **Deterministic before generative** — 44 static rules run first and always; the AI review adds judgment but can never fabricate a finding that fails file verification. Scores stay reproducible when the LLM is unavailable.
- **No database** — an in-memory LRU cache (`owner/repo@sha`, 15-minute TTL), a sliding-window per-IP rate limiter, and `localStorage` for client-side history keep the deployment to a single service with zero infrastructure.
- **Monochrome, shape-coded design** — a strict black/grey/white palette with a collapsible 240px/64px sidebar and a mobile bottom bar. Severity uses geometric SVG shapes plus text labels, so meaning survives grayscale printing and color-vision deficiencies.
- **Rollup WASM override** — `rollup` is aliased to `@rollup/wasm-node` so Vitest runs in environments that block native `.node` addons while remaining compatible with Linux CI.

## Limitations & Roadmap

**Today**

- Public GitHub repositories only (private repositories need OAuth)
- Static rules cover JavaScript, TypeScript, Python, HTML, and CSS; other languages are skipped
- Analysis is capped at 30 prioritized files (100 KB each, 300 KB total)
- Rate limiting and caching are per-instance in-memory state, so limits are approximate on serverless

**Next**

- GitHub OAuth for private repositories and PR-level checks
- Redis-backed cache and rate limiting for accurate cross-instance limits
- Framework-aware rules for React, Vue, and Rust
- Scheduled audits with score trend tracking

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, the quality gates every pull request must pass, and coding conventions. Report vulnerabilities per [SECURITY.md](SECURITY.md).

## License

MIT — see [LICENSE](LICENSE).

---

Built for **PromptWars @ Rungta 2026**.
