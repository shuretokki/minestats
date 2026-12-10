---
format: https://specscore.md/idea-specification
status: Approved
---

# Idea: Refresh profile cards with a GitHub Action

**Status:** Approved
**Date:** 2026-12-10
**Owner:** shuretokki
**Promotes To:** —
**Supersedes:** —
**Related Ideas:** depends_on:render-cli

## Problem Statement

How might we keep profile cards current every day and let people render public
profile data without a personal access token?

## Context

The render CLI supports profile, languages, and repo stats cards with the
workflow token. A profile repository needs a schedule and a way to publish the
updated SVGs to its branch.

## Recommended Direction

Add a composite GitHub Action. Pin the Bun setup action to a commit and install
Bun 1.3.13. Install only production dependencies from the frozen lockfile in the
downloaded action directory. Use the existing CLI and publish the rendered
files with Git.

## Alternatives Considered

- Mise can install Bun, but adds a runtime manager to the profile job.
- Git commit actions can publish changes, but the direct push needs only a small
  script and credentials scoped to a single command.
- Bundling or publishing to npm adds a release artifact to maintain.

## MVP Scope

- Document a SHA-pinned workflow that runs daily and on manual request.
- Accept a config path, an output directory, a card list, and a commit message.
- Accept an optional personal access token. When it is absent, render the
  supported cards with the workflow token and log that contribution calendar
  data needs a personal access token.
- Push only changed SVGs produced by the run to the checked-out branch. Skip
  the commit and push when the staged SVGs match the current commit.

## Not Doing (and Why)

- Calendar layouts and token-needed SVGs need a separate renderer change.
- Pull request publication needs a separate workflow and permission grant.

## Key Assumptions to Validate

| Tier | Assumption | How to validate |
| --- | --- | --- |
| Must-be-true | An unchanged render leaves the branch tip in place. | Publish the same files twice against a local bare Git repository. |
| Must-be-true | A workflow token suffices for the supported cards. | Render with an empty personal token and a fixture transport. |
| Should-be-true | The profile repository permits the workflow token to push. | Run the workflow on a branch that permits direct pushes. |

## SpecScore Integration

- **New Features this would create:** GitHub Action for profile cards.
- **Existing Features affected:** None.
- **Dependencies:** Render CLI and the GitHub source.

## Open Questions

None at this time.
