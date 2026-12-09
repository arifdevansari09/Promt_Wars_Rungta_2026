# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-09

### Added

- Six-dimension repository audit: Code Quality, Security, Efficiency, Testing, Accessibility, and Submission Readiness.
- 44 deterministic static-analysis rules across seven pure analyzers, blended with a structured Gemini review (60/40 static/AI).
- Server-Sent Events progress streaming, in-memory LRU cache per `owner/repo@sha`, and a sliding-window per-IP rate limiter.
- Evidence-backed findings with masked secrets, copy-ready fix prompts, and starter unit-test suggestions.
- JSON and Markdown report exports, local run history with score deltas, and a submission readiness checklist.
- 123 tests across 14 suites with enforced coverage thresholds (90% lines, 88% statements).
- CI pipeline: Prettier, ESLint, strict TypeScript, coverage, and production build on every push and PR.
- CodeQL static analysis and Dependabot dependency updates.
- Security headers: strict CSP, HSTS, COOP/CORP, frame denial, and no `X-Powered-By`.
