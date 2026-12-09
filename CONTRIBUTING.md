# Contributing

Thanks for your interest in PreFlight AI. This project is a Next.js 14 + TypeScript app; the UI and the `POST /api/analyze` route deploy together.

## Setup

```bash
git clone https://github.com/arifdevansari09/Promt_Wars_Rungta_2026.git
cd Promt_Wars_Rungta_2026
npm install
cp .env.example .env.local
npm run dev
```

`GEMINI_API_KEY` enables the AI review; static analysis works without it. See the README for all environment variables.

## Quality Gates

Run the same pipeline locally before opening a pull request — CI enforces it:

```bash
npm run format:check   # Prettier
npm run lint           # ESLint (next/core-web-vitals)
npm run typecheck      # tsc --noEmit, strict mode
npm run test:coverage  # Vitest with coverage thresholds
npm run build          # production build
```

## Conventions

- TypeScript strict mode; avoid `any` and non-null assertions.
- Add TSDoc to exported APIs and explain non-obvious invariants with a short `//` comment.
- Keep deterministic analyzer rules pure: no network or filesystem access inside `src/lib/analyzers`.
- Add unit tests for every new analyzer rule, scoring change, or parser.
- Use conventional commit messages: `feat:`, `fix:`, `docs:`, `test:`, `chore:`.

## Pull Requests

Describe the motivation, the behavior change, and how you verified it. Include screenshots for UI changes and the output of the quality gates.
