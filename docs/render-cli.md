# Render cards locally

Set up Bun and Just using the [contributor guide](../.github/CONTRIBUTING.md#tools).
Run the examples from the repository root.

## Preview cards offline

```sh
just -- render --offline --out "dist/card previews"
```

The command writes `profile.svg`, `languages.svg`, and `repo-stats.svg` using
bundled data and fixed preview dates. Offline mode needs no config or token.

Use `--card profile` to select one configured card. Repeat `--card` to select
more than one. Use `--date 2026-07-12T12:00:00Z` to set the palette date for
all selected cards. Omit `--out` to write to `dist/cards`.

## Render from GitHub

Copy [the example config](render.example.json) and set `githubLogin` and `cards`.
Save it as `minestats.json` in your working directory or pass its path with
`--config`. An explicit path takes precedence. If you pass an unreadable or
invalid path, the command reports that error. If you omit `--config` and
`minestats.json` is missing, the error names both options.

Set `MINESTATS_GITHUB_TOKEN` for a personal token or `GITHUB_TOKEN` for a workflow
token. If you set both, the command uses the personal token. Call the same
entry point directly in a workflow. Set the workflow's working directory before
running the command because relative paths resolve from there.

```sh
bun run src/index.ts --config minestats.json --out dist/cards
```

The command returns `0` after a successful render or when you request help.
Exit `2` indicates an argument, config, or credential error. Exit `1` indicates
a render or output failure. Render errors name the card and leave existing SVGs
in place. An output error during publication can leave earlier files updated.

## Refresh cards in a profile repository

Commit a [`minestats.json`](render.example.json) file to your profile repository.
Set `githubLogin` to the profile to render and list the cards under `cards`.
Save this workflow as `.github/workflows/minestats.yml`. Replace
`REPLACE_WITH_MINESTATS_COMMIT_SHA` with the full commit SHA of the minestats
release you want to use and update the version comment.

```yaml
name: Refresh minestats cards

on:
  schedule:
    - cron: "17 5 * * *"
  workflow_dispatch:

permissions: {}

concurrency:
  group: minestats-${{ github.ref }}
  cancel-in-progress: false

jobs:
  render:
    if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)
    runs-on: ubuntu-24.04
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          ref: ${{ github.ref }}
          persist-credentials: false
      - uses: shuretokki/minestats@REPLACE_WITH_MINESTATS_COMMIT_SHA # vX.Y.Z
        with:
          personal-token: ${{ secrets.MINESTATS_GITHUB_TOKEN }}
```

The workflow runs daily at 05:17 UTC. Run it manually from the Actions tab to
publish the first set of cards. Link to the generated SVGs from your profile
README, for example `assets/minestats/profile.svg`.

| Input | Default | Purpose |
| --- | --- | --- |
| `personal-token` | Empty | Use a personal access token for GitHub API reads. |
| `config-path` | `minestats.json` | Read a config file relative to the profile repository root. |
| `output-dir` | `assets/minestats` | Save SVGs to a tracked directory inside the profile repository. |
| `cards` | All configured cards | Select a subset by putting one configured card name on each line. |
| `commit-message` | `chore: update minestats cards` | Set the message for the commit that updates the SVGs. |

To use the default workflow token for API reads, leave the personal token
secret unset. The Action renders the configured profile, languages, and repo
stats cards and logs that contribution calendar data needs a personal access
token.

The job needs `contents: write` and a branch that permits direct pushes from
the workflow token. The example publishes to the repository's default branch.
The Action requires a checkout of the workflow branch at the workspace root.
When the generated SVGs are unchanged, it skips the commit and push. A push
with the workflow token does not trigger `push` workflows.
