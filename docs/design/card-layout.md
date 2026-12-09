# Card layout

Each sample shows one module in a 495 × 195 px card.
Profile, languages, and repo stats use the same frame, type scale, and world palette.

## Place content on the grid

Set the root `viewBox` to `0 0 495 195`.
Draw the frame at `(1, 1)` with a width of 493 px, a height of 193 px, an 8 px corner radius, and a 2 px stroke.
An 18 px inset on each side leaves 459 px for content.
Three 145 px columns start at `x = 18, 175, 332`, with a 12 px gutter between columns.
The inset matches one label em, and the gutter matches one label character advance.

Place the heading on baseline `y = 40` and the 2 px divider at `y = 52`.
The body starts at `y = 66` and has an 18 px bottom inset.
The four language rows have a baseline pitch of 23 px, which leaves room for ascenders and descenders.

| Module | Body layout |
| --- | --- |
| Profile | Place a 64 × 64 px stone tile at `(18, 74)`. Seed it with the login. Place the name and `@login` at `x = 94` on baselines `110` and `140`. |
| Languages | Draw the 459 × 12 px stacked bar at `y = 66`. Show up to three named shares and group the remaining shares into `Other`. Round cumulative segment edges to whole pixels. Use 8 × 8 px swatches, labels, and right-aligned values on baselines `104`, `127`, `150`, and `173`. |
| Repo stats | Place repository count and total stars in the first two columns. Use baseline `106` for the values and `130` for their labels. Use the full width for the top-repository section, with the heading on baseline `153` and the name and right-aligned star count on `174`. |

Use 18 px Monocraft for headings and labels and 36 px for the profile name and headline counts.
Monocraft uses 1,080 units per em and a 60-unit pixel grid.
These sizes turn each grid step into 1 or 2 px and each 720-unit advance into 12 or 24 px.
Use integer origins and baselines, and reserve space for `...` when a line exceeds its slot.
Unsupported characters use the Monocraft question-mark fallback.
Counts that exceed a display slot use compact notation or scientific notation.
Empty language lists and missing top repositories use in-frame messages.

## Apply the world palette

Use `WorldState.timeOfDay` and `WorldState.season` to pick the frame fill.
Place a 16 × 16 px texture tile at `(461, 24)` and seed it with the module key.

| Time of day | Spring | Summer | Autumn | Winter | Header texture |
| --- | --- | --- | --- | --- | --- |
| Dawn | Lilac Moss `#443d4b` | Rose Clay `#4b3c43` | Russet `#4d3934` | Lavender Slate `#414052` | `dirt` |
| Day | Fern Shade `#354b42` | Harbor Slate `#384651` | Oak Shade `#4b4035` | Frost Slate `#354651` | `grass` |
| Dusk | Plum Fern `#393745` | Mulberry `#433443` | Ember `#49342d` | Twilight Blue `#32364c` | `wood` |
| Night | Pine Ink `#222f2d` | Blue Ink `#232c3d` | Walnut Ink `#302823` | Midnight Slate `#202938` | `stone` |

Use Parchment `#f6f2e9` for primary text, Mist `#d0d8e4` for secondary text, and Slate `#778798` for the frame and divider.
Both text colors must meet 4.5:1 contrast against every world fill.
Use Fern `#90d4a2`, Cornflower `#a9c8ff`, and Amber `#ffd28a` for the first three named language shares and Ash `#afb8c5` for `Other`.
Each share also has a label and percentage.

## Compose the SVG

Pass `{ kind, content }` and a `WorldState` to `composeCard` in `src/cards/samples.ts`.
The `kind` is `profile`, `languages`, or `repo-stats`, and `content` is the payload returned by that module.
The function assembles a frame, a title that summarizes the displayed data, and one body.
It returns builder children in a `Result` that carries any texture palette error.
Pass the children and `cardAttributes` from `src/cards/layout.ts` to `buildSvg`, then handle any `SvgError` before writing the string.
The profile tile uses generated paths, and the renderer omits the avatar, profile, and repository URLs from the SVG.

| Sample | Element ceiling including root | UTF-8 budget |
| --- | ---: | ---: |
| Profile | 17 | 25 KiB |
| Languages | 27 | 48 KiB |
| Repo stats | 16 | 32 KiB |

Each card uses up to 10 elements for the root, frame, divider, title, heading path, and header texture group with up to four paths.
A text line uses one path, and a named texture uses up to four paths, one per used color.
The byte budgets allow 4 KiB of path data per texture and 256 bytes per bounded glyph, plus 2 KiB for the title and markup.
The builder enforces the 256-element and 64 KiB limits on serialized output.

## Regenerate the samples

1. From the repository root, run a one-off Bun script that imports `sampleCards` from `test/unit/cards/fixtures.ts`, `worldState` from `src/world`, `composeCard`, `cardAttributes`, and `buildSvg` from `src/svg/builder.ts`.
   Use the existing offline fixtures. They include the input for the `Other` share and require no tokens or network access.
2. For each fixture, call `worldState(new Date(date))` with the default options, then compose and serialize the card.
   The dates are `2026-07-12T12:00:00Z` for profile, `2026-09-12T19:00:00Z` for languages, and `2026-12-12T21:00:00Z` for repo stats.
   Collect all three successful results before writing any files.
3. Count SVG elements including the root, and measure the UTF-8 byte length with `TextEncoder`.
   Check the counts against the budget table.
4. Write the results as UTF-8 to `docs/design/profile.svg`, `docs/design/languages.svg`, and `docs/design/repo-stats.svg`.
   Run the generator again and compare the newly encoded bytes with the files from the first run.
   Each pair must be byte-identical.

## Open questions

### Issue 5 · Calendar, streak, and totals

- What calendar window fits the frame, and how should partial weeks align?
  Grouping cells into one path per contribution level keeps a full calendar within the element limit.
- What copy should distinguish a required token, an empty calendar, and a temporary failure?
- Which totals should use headline space?

### Issue 6 · Profile, languages, and repo stats

- Should the seeded avatar become the permanent profile treatment?
- How should the profile card display names outside printable ASCII?
- Should language swatches use the card palette or GitHub language colors?
- How should repo stats label stars and the top repository when the returned nodes cover only part of the reported repository count?

### Issue 7 · Recent activity and milestones

- Should recent activity show all five events with short absolute dates, or fewer rows with more room for repository names?
- Should milestones emphasize the last threshold reached or progress toward the next one?

### Shared

- Should the first renderer expose only standalone cards?
  A multi-module card needs slot sizes, a shared output budget, and a placement rule for unavailable modules.
