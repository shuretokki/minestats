---
format: https://specscore.md/idea-specification
status: Approved
---

# Idea: Import Blockbench voxel art for cards

**Status:** Approved
**Date:** 2026-12-10
**Owner:** shuretokki
**Promotes To:** —
**Supersedes:** —
**Related Ideas:** extends:render-cli

## Problem Statement

How might we turn original Blockbench cube art into repeatable card decoration
within the SVG element and byte limits?

## Context

Cards use procedural textures and a guarded SVG builder. Colored voxel art adds
depth while fitting the same rendering pipeline.

## Recommended Direction

Validate a flat `.bbmodel` subset with Zod. Project unit cubes onto an integer
grid, resolve visibility, and combine the visible geometry into one path per
fill. Read and decode the file at the boundary.

## Alternatives Considered

- A full Blockbench loader brings texture and scene handling beyond this subset.
- A matrix library supplies transforms. Visibility still needs exact grid math.
- Greedy meshing reduces exposed faces. Camera occlusion still needs a separate
  calculation.

## MVP Scope

- Import up to 64 unit cubes with up to eight authored colors.
- Reject nested groups, rotation, other element types, and duplicate cells.
- Add up to 25 SVG elements and 12 KiB for one piece of decoration.
- Verify repeatable bytes and guarded card composition with offline fixtures.
- Document the color convention and original-art requirement.

## Not Doing (and Why)

- Texture import belongs to a separate change.
- Original source art will follow after the export rules are in place.

## Key Assumptions to Validate

| Tier | Assumption | How to validate |
| --- | --- | --- |
| Must-be-true | Color grouping preserves occlusion. | Check a partially hidden cube in the two-color fixture. |
| Must-be-true | A decoration fits the card budget and renders repeatably. | Compare two offline renders and measure both limits. |

## SpecScore Integration

- **New Features this would create:** Voxel art import.
- **Existing Features affected:** None.
- **Dependencies:** Guarded SVG builder and card layout.

## Open Questions

None at this time.
