---
format: https://specscore.md/idea-specification
status: Approved
---

# Idea: Render configured cards from the command line

**Status:** Approved
**Date:** 2026-12-10
**Owner:** shuretokki
**Promotes To:** —
**Supersedes:** —
**Related Ideas:** —

## Problem Statement

How might we give contributors a repeatable way to preview cards locally, and
give a scheduled workflow the same render command for live GitHub data?

## Context

Profile, languages, and repo stats already have layouts and deterministic
preview data. The GitHub source accepts an injected transport and credentials.

## Recommended Direction

Use a Bun entry point behind `just render`. Parse arguments with `parseArgs` and
validate JSON with Zod. Keep network access, credentials, and file operations
at the boundary.

## Alternatives Considered

- Citty and Commander generate help, but a single command needs few flags.
- TOML, YAML, and Cosmiconfig provide features beyond loading one JSON file.

## MVP Scope

- Render every configured card as one SVG. Allow selection, output directory,
  and render date overrides.
- Support token-free offline previews and live runs with a personal or workflow
  token. For live runs, use `--config` when supplied and `minestats.json` in the
  working directory otherwise. If both are absent, name both options and exit 2.
- Report the card and reason on a render failure, exit 1, and keep existing SVGs.

## Not Doing (and Why)

- Layouts for other modules and placeholder SVGs are separate design work.
- The scheduled workflow belongs to GitHub issue 13.

## Key Assumptions to Validate

| Tier | Assumption | How to validate |
| --- | --- | --- |
| Must-be-true | Offline rendering needs no credentials or network. | Render the three bundled previews twice and compare the files. |
| Should-be-true | Both live credentials work through the same command. | Exercise both paths with an injected GitHub transport. |

## SpecScore Integration

- **New Features this would create:** Render CLI.
- **Existing Features affected:** None.
- **Dependencies:** Existing GitHub source and card layouts.

## Open Questions

None at this time.
