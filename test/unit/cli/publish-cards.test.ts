import { afterEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(
  new URL("../../../action/publish.sh", import.meta.url),
);
const directories: Array<string> = [];
const testOnLinux = test.skipIf(process.platform !== "linux");
const branch = "refs/heads/main";
const message = "chore: update cards";
const identity = "minestats-test";
const email = "minestats-test@example.com";
const env = {
  PATH: process.env["PATH"],
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: identity,
  GIT_AUTHOR_EMAIL: email,
  GIT_COMMITTER_NAME: identity,
  GIT_COMMITTER_EMAIL: email,
  LC_ALL: "C",
};

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((path) => rm(path, { recursive: true, force: true })),
  );
});

function git(cwd: string, ...args: ReadonlyArray<string>) {
  const result = Bun.spawnSync(["git", ...args], { cwd, env });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  return result.stdout.toString().trim();
}

async function setup() {
  const directory = await mkdtemp(join(tmpdir(), "minestats-publish-"));
  directories.push(directory);
  const repo = join(directory, "profile repo");
  const remote = join(directory, "remote.git");
  const rendered = join(directory, "rendered");
  git(directory, "init", "--initial-branch=main", repo);
  git(directory, "init", "--bare", "--initial-branch=main", remote);
  git(repo, "commit", "--allow-empty", "-m", "initial commit");
  git(repo, "push", remote, branch);
  await mkdir(rendered);
  await writeFile(join(rendered, "profile.svg"), "<svg/>\n");
  return { repo, remote, rendered };
}

interface PublishOptions {
  readonly output?: string;
  readonly ref?: string;
}

function publish(
  { repo, remote, rendered }: Awaited<ReturnType<typeof setup>>,
  { output = "card output", ref = branch }: PublishOptions = {},
) {
  return Bun.spawnSync(
    ["bash", script, rendered, output, message, ref, remote],
    {
      cwd: repo,
      env,
    },
  );
}

testOnLinux("publishes generated SVGs and skips an unchanged run", async () => {
  const fixture = await setup();
  const { repo, remote, rendered } = fixture;
  await mkdir(join(repo, "card output"));
  await writeFile(join(repo, "card output", "unrelated.svg"), "<svg/>\n");
  git(repo, "add", "card output/unrelated.svg");
  await writeFile(join(rendered, "discard.txt"), "not an SVG\n");

  const first = publish(fixture);
  expect(first.exitCode, first.stderr.toString()).toBe(0);
  const tip = git(repo, "rev-parse", "HEAD");
  expect(git(remote, "rev-parse", branch)).toBe(tip);
  expect(git(remote, "log", "-1", "--format=%s", branch)).toBe(message);
  expect(git(remote, "ls-tree", "-r", "--name-only", branch)).toBe(
    "card output/profile.svg",
  );
  expect(git(repo, "diff", "--cached", "--name-only")).toBe(
    "card output/unrelated.svg",
  );

  const second = publish({ ...fixture, remote: join(repo, "missing-remote") });
  expect(second.exitCode, second.stderr.toString()).toBe(0);
  expect(git(repo, "rev-parse", "HEAD")).toBe(tip);
});

testOnLinux("rejects unsafe output paths before publishing", async () => {
  const fixture = await setup();
  const { repo, remote, rendered } = fixture;
  const tip = git(repo, "rev-parse", "HEAD");
  await symlink(rendered, join(repo, "escape"), "dir");
  await mkdir(join(repo, "linked"));
  await symlink(
    join(rendered, "profile.svg"),
    join(repo, "linked", "profile.svg"),
  );

  for (const path of [
    "../elsewhere",
    rendered,
    ".git/cards",
    "escape",
    "linked",
  ]) {
    const result = publish(fixture, { output: path });
    expect(result.exitCode, result.stderr.toString()).toBe(2);
  }
  expect(git(repo, "rev-parse", "HEAD")).toBe(tip);
  expect(git(remote, "rev-parse", branch)).toBe(tip);
  expect(git(repo, "diff", "--cached", "--name-only")).toBe("");
});

testOnLinux("rejects a mismatched branch and a detached head", async () => {
  const fixture = await setup();
  const { repo } = fixture;
  expect(publish(fixture, { ref: "refs/heads/other" }).exitCode).toBe(2);
  git(repo, "checkout", "--detach");
  expect(publish(fixture).exitCode).toBe(2);
  expect(git(repo, "status", "--porcelain")).toBe("");
});

testOnLinux("preserves the remote tip on a non-fast-forward push", async () => {
  const fixture = await setup();
  const { repo, remote } = fixture;
  const other = join(repo, "..", "other");
  git(repo, "clone", remote, other);
  git(other, "commit", "--allow-empty", "-m", "concurrent update");
  git(other, "push", remote, branch);
  const tip = git(remote, "rev-parse", branch);

  const result = publish(fixture);
  expect(result.exitCode).toBe(1);
  expect(result.stderr.toString()).toContain("[rejected]");
  expect(git(remote, "rev-parse", branch)).toBe(tip);
});
