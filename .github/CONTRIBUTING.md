# Contributing to minestats

By taking part, you agree to follow the [code of conduct](./CODE_OF_CONDUCT.md).
Report security problems privately through the [security policy](./SECURITY.md).

## Reporting a problem or an idea

1. Search the existing issues first.
2. Pick the form for a bug report, feature request, or documentation request.
3. Fill in each field and include steps to reproduce a bug.

## Proposing a change

Use the assigned checkout and branch.
For a new branch, start from `main` and use `type/short-topic`, for example `fix/broken-link`.
If you are contributing externally, fork the repository, clone your fork, and branch from upstream `main`. See [GitHub's forking guide](https://docs.github.com/en/get-started/quickstart/fork-a-repo).

1. Make one logical change per commit.
2. Before pushing, run `just check` and any additional checks that apply to the change. See [Commands](#commands).
3. Push the branch if you are assigned to do so. When opening the pull request, fill in the template and link the issue, for example `Closes #123`.

## Commit messages and pull request titles

Use `type(scope): summary` with an optional scope. Follow [Conventional Commits](https://www.conventionalcommits.org/).
Use an imperative summary in lower case and keep the whole line to 72 characters or fewer.
Mark a breaking change with `!`, for example `feat!: drop the old option`.

## Review

Maintainers review in the pull request thread.
Push follow-up commits to the same branch.
A maintainer decides whether to squash merge once the required checks pass.

## Working on the project

### Tools

#### Mise

Have Git and mise available, then run these commands from the repository root.
Windows CI uses mise, which pins PowerShell 7 for command recipes on native Windows.

```sh
mise install
mise exec -- bun install --frozen-lockfile
mise exec -- just --list
mise exec -- just check
```

Run the Bun install in each fresh worktree. When using mise, prefix the `just`, `bun`, and `bunx` commands below with `mise exec --`.

#### Nix

On x86-64 or ARM64 Linux, enter the development shell with `nix develop`.
Run `bun install --frozen-lockfile` and `just check` inside the shell. With nix-direnv, run `direnv allow` to load the shell automatically.

Both routes provide Just, Bun, Node.js, and the check tools. Bun installs the project dependencies.
Copier is optional for template updates, Knope for release notes, and `gh` for GitHub issue workflows such as verifying linked issues in `just pm close`.

### Commands

- `just --list` lists root recipes and shows `pm` as a module. Run `just --list pm` to see its recipes.
- `just check` runs the shared checks in parallel, including unit tests and the format check.
- Run `just typecheck` or `just ast-grep` on its own for faster feedback. `just format` writes files by default. Use `just format --check` to check without writing.
- Use `just doctor` to print platform, checkout root, and tool versions. Use `just drift` to compare installed versions with the pins.
- Run `just hooks` to install the prek hooks for staged checks, Conventional Commits, and the pre-push check.

Run these additional checks when they apply.

- `just coverage` enforces line and function coverage. Run it when you change TypeScript behavior or unit tests.
- `just mutate` measures which source mutations the unit tests catch. Run it when you change logic or strengthen its tests.
- `just e2e` runs the Playwright smoke tests. Run it when you change browser-visible behavior or browser test setup. Install Chromium first with `bunx --no-install playwright install chromium`.
- `just pm validate` checks the SpecScore tree before a pull request that changes specs.

### Where to edit

| Task | Edit |
| --- | --- |
| Change application or library behavior | `src/` |
| Change unit tests | `test/unit/` |
| Change browser smoke tests | `test/e2e/` |
| Change test data, such as GitHub responses | `test/fixtures/` |
| Change a Bun dependency | Pin an exact version in `package.json`, regenerate `bun.lock`, and review both files. |
| Add a recipe | `justfile`, or `.config/just/pm.just` for management recipes |
| Add a tool or package | `nix/packages.nix` and `.config/mise.toml` |
| Change a check | Edit its configuration under `.config/`, its recipe in `justfile`, or its CI invocation in `.github/workflows/checks.yml`, as applicable. |

Run one unit test file with `bun test ./test/unit/parse-label.test.ts`.

### Management

On a fresh clone, run `just pm bootstrap` to rebuild the Beads issue database from `.beads/issues.jsonl`.
GitHub issues are the source of truth. Run `just pm triage` after issues change to pull them into Beads and refresh the JSONL file.
Use `just pm ready` to list ready issues and `just pm changes` to list SpecScore Ideas.
Run `just pm close <id>` to close and verify an issue. Pass multiple IDs to close them together.

Use `docs/` as the SpecScore project root. Write a change spec before altering tools, recipes, or checks.
Create an Idea to explore a problem, proposed direction, and minimum scope. Create or update a Feature to record a subsystem's requirements. See the [specification guide](../docs/spec/README.md).
Run `just pm validate` before opening a pull request that changes specs.

### Add a recipe

Recipes live in `justfile`. Give each recipe a `[group]`, and put a one-line summary on the last comment line above it.
Management recipes live in `.config/just/pm.just`.

### Add a tool or package

Recipes, hooks, and workflows may only call tools pinned in `.config/mise.toml` and `nix/packages.nix`. Add the pin when a change needs a new tool.

### Windows

Command recipes use PowerShell on Windows and Bash on Unix. Python script recipes run through uv.
Keep the line endings set by `.gitattributes`. Text defaults to LF, with CRLF for `.bat`, `.cmd`, and `.ps1` files.

## TypeScript

Run `just ast-grep` to scan `src/` and test the rules in `.config/rules/`.

- Access `fetch`, `JSON.parse`, `localStorage`, and `sessionStorage` only under `src/boundary/`. Inject network functions into callers, as the GitHub source does with its transport.
- Return a neverthrow `ResultAsync` from exported asynchronous APIs. Wrap Promise-based work inside the implementation.
- Use type annotations or narrowing in place of `as` type assertions. The rule allows `as const`.
- Keep compiler and lint suppression directives out of source comments.

Run `just depcruise` to check the dependency graph for `src/` and `test/`.
Avoid cycles and imports from source into tests. Every source module except `src/index.ts` needs a dependent in source or tests. Use exported package subpaths that resolve.

## Maintainer tasks

### After rendering a new project

Run `git init` in the rendered project, then `just pm init` to initialize Beads and set up or check SpecScore under `docs/`.
Check that `project.org` and `project.repo` in `docs/specscore.yaml` match the GitHub owner and repository.

### Update from the template

Run `copier update` and review the diff. Resolve any conflicts with local edits.
If a legacy devenv-generated pre-commit hook blocks `just hooks`, remove that generated hook before retrying. Preserve any custom hooks.
For release notes, run `knope document-change` to create a change file.

#### Update from OpenSpec

After updating the template, activate its toolchain. Convert living requirements into Features under `docs/spec/features/` and pending proposals into Ideas under `docs/spec/ideas/`.
Create the documents with `specscore feature new --project docs --title "Feature title"` and `specscore idea new <slug> --project docs`.
Run `just pm validate`. After validation passes and the originals are committed or backed up, remove the old `openspec/` tree and its generated integrations.

## Licence

Your contribution falls under the licence of this repository.
