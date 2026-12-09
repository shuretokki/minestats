# Contributing to minestats

This guide is for people who want to change minestats.
Changes arrive as [pull requests](https://docs.github.com/pull-requests) on GitHub.
You need a GitHub account and basic knowledge of Git.

By taking part, you agree to follow the [code of conduct](./CODE_OF_CONDUCT.md).
Report a security problem as described in the [security policy](./SECURITY.md), not in a public issue.

## Reporting a problem or an idea

1. Search the existing issues first.
2. Open a new issue and pick the form that fits: bug report, feature request or documentation request.
3. Fill in each field. Maintainers can act faster on a report that has steps to reproduce.

## Proposing a change

1. [Fork](https://docs.github.com/en/get-started/quickstart/fork-a-repo) the repository and clone your fork.
2. Create a branch from the default branch. Name it after the change, for example `fix/broken-link`.
3. Make one logical change per commit.
4. Run the project checks before you push. The pull request template lists them.
5. Open a pull request, fill in the template, and link the issue it closes.

## Commit messages and pull request titles

Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`.
Write the summary in the imperative, in lower case, in 72 characters or fewer.
Mark a breaking change with `!`, for example `feat!: drop the old option`.

## Review

Maintainers review in the pull request thread.
Push follow-up commits to the same branch. Do not open a second pull request for the same change.
A pull request merges as one squashed commit once the required checks pass.

## Working on the project

### Tools

With Nix, run commands inside `nix develop`. If you use nix-direnv, run `direnv allow` once to enter the shell automatically.
Without Nix, install the tools listed in `nix/packages.nix` for the project.
Native Windows requires PowerShell 7 to run Just recipes.
Install the pinned tools with `mise install` and run recipes through `mise exec -- just`.
Git hooks load the pinned tools through mise when it is on `PATH`. Otherwise, they use `prek` directly, including from a Nix shell.

### After rendering a new project

Run `git init` in the new project before initializing the integrations.
On native Windows, use `mise exec -- just` for the Just commands below.

Run `just pm init` to set up Beads and initialize SpecScore under `docs/`.

### Commands

- `just --list` shows every recipe.
- `just check` runs the project checks in parallel.
- `just lint` runs the text and YAML linters.
- `just hooks` installs the pre-commit hook. It runs REUSE, typos, actionlint, yamllint, rumdl and Gitleaks against staged changes.
- `just pm ready` lists issues that are ready to start.
- `just pm close <id>` closes an issue and verifies its state.
- `just pm changes` lists SpecScore ideas.
- `just pm skills --harness claude` syncs skills for the installed SpecScore version into this checkout's `.claude/skills/`.
- `knope document-change` adds a change file in `.changeset/` for the next release notes.
- `copier update` pulls template changes into this project.

### Where to edit

| Task | Edit |
| --- | --- |
| Add a recipe | `justfile`, or `.config/just/pm.just` for management recipes |
| Add a tool or package | `nix/packages.nix` and `.config/mise.toml` |
| Change a check | `justfile` and `.github/workflows/checks.yml` |
| Pull template changes | `copier update` |

### Management

- `bd` holds tasks and issues in `.beads`. Pass multiple IDs to `just pm close` to close them together. Set `github.repository` in Beads to sync the closed issues to GitHub. The recipe uses `gh` to verify linked issues.
- On a fresh clone, run `just pm bootstrap` to rebuild the issue database from `.beads/issues.jsonl`. Then run `just pm ready` to list ready issues.
- SpecScore holds change specs in `docs/spec/`. Use `docs/` as the project root and write a change before work that alters tools, recipes or checks.
- Before creating a Feature, set `project.org` and `project.repo` in `docs/specscore.yaml` to your GitHub owner and repository if Copier left them incomplete.
- Run `just pm validate` before opening a pull request that changes the specs.

#### Update from OpenSpec

After `copier update`, activate the updated toolchain. Copier adds the SpecScore starter files and preserves your existing `openspec/` files. Convert living requirements into SpecScore Features under `docs/spec/features/` and pending work into Ideas under `docs/spec/ideas/`. Use `specscore feature new --project docs` and `specscore idea new <slug> --project docs` to create the new documents.

Run `just pm validate` to check the converted specs. Once they pass and you have committed or backed up the originals, remove `openspec/` and any old generated OpenSpec skills and commands. Run `just pm skills --harness claude` to install the new Claude skills in the checkout.

### Add a recipe

Recipes live in `justfile`. Give each recipe a `[group]`, and put a one-line summary on the last comment line above it.
Management recipes live in `.config/just/pm.just`.

### Add a tool or package

Add each tool to `nix/packages.nix` and pin it in `.config/mise.toml`. Never install tools globally.

### Update from the template

Run `copier update` to pull template changes. Hand edits to generated files conflict like any other change, so resolve them in the diff.
If your previous template revision still declares setup tasks, review it first and pass `--trust` together with `--skip-tasks` for the one-time upgrade to a task-free revision.
If devenv installed your old hook, remove its generated pre-commit hook before running `just hooks` again.

### Windows

- Install tools with `mise install`. Pins live in `.config/mise.toml`, including PowerShell 7.
- To install PowerShell 7 system-wide, run `winget install Microsoft.PowerShell`.
- Run `mise exec -- just check` to run the checks and `mise exec -- just drift` to compare installed tools with the pins. Minor mismatches fail.
- Command recipes use PowerShell on Windows and Bash elsewhere. Script recipes use Python through uv.
- Windows checkouts turn into CRLF. Keep `.gitattributes` in place.
- `just` on PowerShell cannot use `set positional-arguments`.
- `mise` npm tools need mise 2026.11.3 or newer.
## TypeScript

Run `bun install` before the checks. Use `just format` to apply the formatter and
`just check` to run the fast checks. Use `just coverage` for the coverage gates,
`just mutate` for mutation testing, and `just e2e` for the Playwright smoke test.
Install Chromium for Playwright with `bunx --no-install playwright install chromium`.
Run `just hooks` to install the prek hooks, including the Conventional Commits check.
Commit the generated `bun.lock` to keep installs reproducible.


## Licence

Your contribution falls under the licence of this repository.
