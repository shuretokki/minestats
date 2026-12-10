# Shared recipes for this project.
# Give each recipe a group, and put its summary on the last comment line.
set minimum-version := "1.56.0"
set default-list
set lazy
set export
set ignore-comments

[unix]
set shell := ["bash", "-euo", "pipefail", "-c"]

[windows]
set shell := ["pwsh.exe", "-NoLogo", "-NoProfile", "-Command"]

[group("pm")]
mod pm '.config/just/pm.just'

root := justfile_directory()
system := os() + "/" + arch()
in_ci := env("CI", "false")

alias c := check
alias l := lint

# Render configured cards to SVG files.
[group("render")]
[positional-arguments]
[script("uv", "run", "--no-project", "--script")]
render *args:
    import subprocess
    import sys

    raise SystemExit(subprocess.call(["bun", "run", "src/index.ts", *sys.argv[1:]]))

# Run every check in parallel.
[group("checks")]
[parallel]
check: lint actions links typecheck lint-ts test knip depcruise ast-grep semgrep

# Run text and YAML linters.
[group("checks")]
[parallel]
lint: typos yamllint

[group("checks")]
typos *args:
    {{ require("typos") }} --config .config/typos.toml {{ args }}

# Lint every YAML file in strict mode.
[group("checks")]
yamllint *paths=".":
    {{ require("yamllint") }} --strict -c .config/yamllint.yaml {{ paths }}

# Check workflows with actionlint, zizmor and pinact.
[group("checks")]
[parallel]
actions: actionlint zizmor pinact

[group("checks")]
actionlint:
    {{ require("actionlint") }}

# Audit workflows for insecure patterns.
[group("checks")]
zizmor:
    {{ require("zizmor") }} .github/workflows action.yml

# Verify that every action is pinned to a commit SHA.
[group("checks")]
pinact:
    {{ require("pinact") }} run --check

# Check links, offline by default.
[group("checks")]
links mode="--offline" *args:
    {{ require("lychee") }} {{ mode }} --no-progress --config .config/lychee.toml {{ args }} .

# Check licence headers.
[group("checks")]
[script("uv", "run", "--no-project", "--script")]
reuse:
    import shutil
    import subprocess

    reuse = shutil.which("reuse")
    command = [reuse] if reuse else ["uvx", "--from", "reuse[charset-normalizer]==6.2.0", "reuse"]
    raise SystemExit(subprocess.call([*command, "lint"]))

# Pin every action to a commit SHA. This rewrites workflow files.
[confirm("Rewrite the workflows to pin every action?")]
[group("fixes")]
pin:
    {{ require("pinact") }} run

# Delete caches and build folders.
[confirm("Delete .direnv?")]
[group("fixes")]
[script("uv", "run", "--no-project", "--script")]
clean:
    import shutil
    from pathlib import Path

    for path in map(Path, [".direnv"]):
        if path.is_dir() and not path.is_symlink():
            shutil.rmtree(path)
        else:
            path.unlink(missing_ok=True)

# Install Git hooks that run prek.
[group("fixes")]
[script("uv", "run", "--no-project", "--script")]
hooks:
    import subprocess
    from pathlib import Path

    stages = ["pre-commit", "commit-msg", "pre-push"]
    marker = b"written by just hooks"
    hooks = {}
    for stage in stages:
        hook = Path(subprocess.check_output(
            ["git", "rev-parse", "--git-path", f"hooks/{stage}"], encoding="utf-8",
        ).rstrip("\n"))
        if hook.is_symlink() or (hook.exists() and marker not in hook.read_bytes()):
            raise SystemExit(f"{hook} exists and was not written by just hooks.")
        hooks[hook] = stage
    for hook, stage in hooks.items():
        command = "prek run --config .config/prek.yaml --stage pre-commit"
        if stage != "pre-commit":
            command = f'prek hook-impl --config .config/prek.yaml --hook-type {stage} -- "$@"'
        shim = (
            "if command -v mise >/dev/null 2>&1; then\n"
            f"    exec mise exec -- {command}\n"
            "fi\n"
            f"exec {command}\n"
        )
        hook.parent.mkdir(parents=True, exist_ok=True)
        hook.write_bytes(b"#!/bin/sh\n# " + marker + b"\n" + shim.encode())
        hook.chmod(hook.stat().st_mode | 0o111)

# Print platform, project root and tool versions.
[group("info")]
[no-cd]
doctor:
    @echo "system: {{ system }}"
    @echo "root:   {{ root }}"
    @echo "ci:     {{ in_ci }}"
    {{ require("typos") }} --version
    {{ require("yamllint") }} --version
    {{ require("actionlint") }} --version
    {{ require("zizmor") }} --version
    {{ require("pinact") }} --version
    {{ require("lychee") }} --version

export JUST_DRIFT_PATH := env("PATH")

# Patch mismatches only warn, because nixpkgs trails each release by days.
# Compare each installed tool with its pin in .config/mise.toml.
[group("info")]
[script("uv", "run", "--no-project", "--python", ">=3.11", "--script")]
drift:
    import os
    import re
    import shutil
    import subprocess
    import tomllib
    from pathlib import Path

    config = Path(".config/mise.toml")
    tools = tomllib.loads(config.read_text(encoding="utf-8"))["tools"]
    path = os.environ["JUST_DRIFT_PATH"]
    environment = {**os.environ, "PATH": path}
    executable_names = {"beads": "bd", "PowerShell": "pwsh"}
    failed = False
    for key, tool in tools.items():
        package = re.split(r"[/:]", key)[-1]
        options = {"version": tool} if isinstance(tool, str) else tool
        pin = options["version"]
        name = options.get("bin", executable_names.get(package, package))
        executable = shutil.which(name, path=path)
        if executable is None:
            print(f"missing: {name} (pin {pin})")
            failed = True
            continue
        result = subprocess.run(
            [executable, "--version"], env=environment,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace",
        )
        version = re.search(r"\d+\.\d+\.\d+", result.stdout)
        if result.returncode or not version:
            print(f"unknown version: {name} (pin {pin})")
            failed = True
            continue
        installed = version[0]
        if installed.rsplit(".", 1)[0] != pin.rsplit(".", 1)[0]:
            print(f"drift: {name} is {installed}, {config.as_posix()} pins {pin}")
            failed = True
        elif installed != pin:
            print(f"warn: {name} is {installed}, {config.as_posix()} pins {pin}")
    raise SystemExit(failed)

# Check TypeScript types with the strict compiler settings.
[group("checks")]
typecheck:
    bunx --no-install tsc --noEmit

# Check formatting and run the type-aware TypeScript linter.
[group("checks")]
lint-ts: (format "--check")
    bunx --no-install oxlint --config .config/oxlint.config.ts --type-aware --deny-warnings

# Format JavaScript, TypeScript, and their tool configuration.
[arg("mode", pattern="--write|--check")]
[group("fixes")]
format mode="--write":
    bunx --no-install oxfmt {{ mode }} src test package.json tsconfig.json .config/commitlint.config.ts .config/oxlint.config.ts .config/oxlint-plugin.mjs .config/playwright.config.ts .config/.dependency-cruiser.cjs .config/.dependency-cruiser-reporter.mjs .config/knip.json .config/stryker.config.json

# Run the Bun unit tests.
[group("checks")]
test:
    bun test

# Run the unit tests and enforce line and function coverage thresholds.
[group("checks")]
coverage:
    bun test --coverage

# Report how many source mutations the unit tests catch.
[group("checks")]
mutate:
    bunx --no-install stryker run .config/stryker.config.json

# Run the Playwright smoke tests.
[group("checks")]
e2e:
    bunx --no-install playwright test --config .config/playwright.config.ts

# Find unused files, exports, and dependencies.
[group("checks")]
knip:
    bunx --no-install knip -c .config/knip.json --no-progress

# Check the source and test dependency graph.
[group("checks")]
depcruise:
    bunx --no-install depcruise --config .config/.dependency-cruiser.cjs --output-type 'plugin:file:///{{ replace(root, "\\", "/") }}/.config/.dependency-cruiser-reporter.mjs' src test

# Scan the source tree and test the ast-grep rules.
[group("checks")]
ast-grep:
    bunx --no-install ast-grep scan --config .config/sgconfig.yml src
    bunx --no-install ast-grep test --config .config/sgconfig.yml --skip-snapshot-tests

# Scan source and tests with the Semgrep rules.
[group("checks")]
semgrep:
    {{ require("semgrep") }} scan --config .config/.semgrep.yml --metrics=off --disable-version-check --disable-nosem --strict --error src test


[group("info")]
fmt-check:
    just --unstable --fmt --check
