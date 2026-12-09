# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | Yes       |

## Reporting a Vulnerability

Please report suspected vulnerabilities privately. Do not open a public issue.

- Open a private [security advisory](https://github.com/arifdevansari09/Promt_Wars_Rungta_2026/security/advisories/new), or
- Contact the maintainer through the contact details on their GitHub profile.

Include the affected endpoint or version, reproduction steps, impact, and any suggested fix. We aim to acknowledge reports within 48 hours and ship a fix for confirmed issues within 7 days.

## Security Design

- Only public GitHub repositories are fetched, over HTTPS, from the GitHub REST API.
- Secrets detected in analyzed code are masked before they leave the server (`AKIA****`).
- Request bodies are validated with zod and capped at 2 KB.
- Responses carry a strict Content-Security-Policy and related headers (see `next.config.mjs`).
- AI-generated findings are schema-validated and file-existence-checked before display.
- Requests are rate limited per IP; results are cached per `owner/repo@sha`.
