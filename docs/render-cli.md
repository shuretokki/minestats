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
