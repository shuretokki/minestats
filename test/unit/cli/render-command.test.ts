import { afterEach, expect, mock, test } from "bun:test";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runRenderCommand } from "../../../src/boundary/render-command";
import graphqlSuccess from "../../fixtures/github/graphql-success.json";

const directories: Array<string> = [];
const entry = fileURLToPath(new URL("../../../src/index.ts", import.meta.url));
const workflowEnv = { GITHUB_TOKEN: "fixture-workflow-token" };

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), "minestats-render-"));
  directories.push(cwd);
  return cwd;
}

afterEach(async () => {
  const paths = directories.splice(0);
  const options = { recursive: true, force: true };
  const cleanup = paths.map((path) => rm(path, options));
  await Promise.all(cleanup);
});

function transportReturning(response: Response) {
  return mock((_url: string, _init: RequestInit) => {
    return Promise.resolve(response.clone());
  });
}

function writeConfig(path: string, githubLogin: string, cards: Array<string>) {
  return writeFile(path, JSON.stringify({ githubLogin, cards }));
}

test("uses an explicit config before the default", async () => {
  const cwd = await workspace();
  const defaultPath = join(cwd, "minestats.json");
  await writeConfig(defaultPath, "default-login", ["languages"]);
  const path = "custom config.json";
  await writeConfig(join(cwd, path), "explicit-login", ["profile"]);
  const transport = transportReturning(Response.json(graphqlSuccess));
  const env = { ...workflowEnv, MINESTATS_GITHUB_TOKEN: "fixture-pat" };
  const context = { cwd, env, transport };
  const result = await runRenderCommand(["--config", path], context);

  expect(result.isOk()).toBe(true);
  expect(await readdir(join(cwd, "dist/cards"))).toEqual(["profile.svg"]);
  const request = transport.mock.calls[0]?.[1];
  expect(request?.body).toContain('"login":"explicit-login"');
  expect(request?.body).toContain("contributionsCollection");
  expect(new Headers(request?.headers).get("Authorization")).toBe(
    "Bearer fixture-pat",
  );
});

test("uses the default config with a workflow token", async () => {
  const cwd = await workspace();
  await writeConfig(join(cwd, "minestats.json"), "default-login", [
    "profile",
    "languages",
    "repo-stats",
  ]);
  const transport = transportReturning(Response.json(graphqlSuccess));
  const env = { ...workflowEnv, MINESTATS_GITHUB_TOKEN: "" };
  const context = { cwd, env, transport };
  const result = await runRenderCommand([], context);

  expect(result.isOk()).toBe(true);
  expect((await readdir(join(cwd, "dist/cards"))).sort()).toEqual([
    "languages.svg",
    "profile.svg",
    "repo-stats.svg",
  ]);
  expect(transport).toHaveBeenCalledTimes(1);
  const request = transport.mock.calls[0]?.[1];
  expect(request?.body).toContain('"login":"default-login"');
  expect(request?.body).not.toContain("contributionsCollection");
  expect(new Headers(request?.headers).get("Authorization")).toBe(
    "Bearer fixture-workflow-token",
  );
});

test("names both config options when neither exists", async () => {
  const cwd = await workspace();
  const transport = transportReturning(Response.json(graphqlSuccess));
  const context = { cwd, env: workflowEnv, transport };
  const result = await runRenderCommand([], context);
  const { exitCode, message } = result._unsafeUnwrapErr();

  expect(exitCode).toBe(2);
  expect(message).toContain("--config");
  expect(message).toContain("minestats.json");
  expect(transport).not.toHaveBeenCalled();
});

test("rejects a broken explicit config without fallback", async () => {
  const cwd = await workspace();
  await writeConfig(join(cwd, "minestats.json"), "octocat", ["profile"]);
  await writeFile(join(cwd, "broken.json"), "{");
  const transport = transportReturning(Response.json(graphqlSuccess));
  const context = { cwd, env: workflowEnv, transport };

  for (const path of ["missing.json", "broken.json", "."]) {
    const result = await runRenderCommand(["--config", path], context);
    expect(result._unsafeUnwrapErr().exitCode).toBe(2);
  }
  expect(transport).not.toHaveBeenCalled();
});

test("rejects live rendering with only blank credentials", async () => {
  const cwd = await workspace();
  await writeConfig(join(cwd, "minestats.json"), "octocat", ["profile"]);
  const transport = transportReturning(Response.json(graphqlSuccess));
  const result = await runRenderCommand([], {
    cwd,
    env: { GITHUB_TOKEN: " " },
    transport,
  });

  expect(result._unsafeUnwrapErr().exitCode).toBe(2);
  expect(transport).not.toHaveBeenCalled();
});

test("repeats offline previews without config or network", async () => {
  const cwd = await workspace();
  const transport = transportReturning(Response.json(graphqlSuccess));
  const context = { cwd, env: {}, transport };
  const args = ["--offline", "--out", "card previews"];
  const output = join(cwd, "card previews");

  expect((await runRenderCommand(args, context)).isOk()).toBe(true);
  const files = (await readdir(output)).sort();
  expect(files).toEqual(["languages.svg", "profile.svg", "repo-stats.svg"]);
  const before = await Promise.all(
    files.map((name) => readFile(join(output, name))),
  );
  expect(before[0]?.toString()).toContain("Other 1%");

  expect((await runRenderCommand(args, context)).isOk()).toBe(true);
  const after = await Promise.all(
    files.map((name) => readFile(join(output, name))),
  );
  expect(after).toEqual(before);
  expect(transport).not.toHaveBeenCalled();
});

test("applies an offline selection and date override", async () => {
  const cwd = await workspace();
  await writeConfig(join(cwd, "custom.json"), "ignored-login", [
    "profile",
    "languages",
  ]);
  const result = await runRenderCommand(
    [
      "--offline",
      "--config",
      "custom.json",
      "--card",
      "languages",
      "--date",
      "2026-12-12T21:00:00Z",
    ],
    { cwd, env: {} },
  );

  const output = join(cwd, "dist/cards");
  expect(result.isOk()).toBe(true);
  expect(await readdir(output)).toEqual(["languages.svg"]);
  expect(await readFile(join(output, "languages.svg"), "utf8")).toContain(
    'fill="#202938"',
  );
});

test("preserves published files when live data fails", async () => {
  const cwd = await workspace();
  await writeConfig(join(cwd, "minestats.json"), "octocat", [
    "profile",
    "languages",
  ]);
  const preview = await runRenderCommand(["--offline"], { cwd, env: {} });
  expect(preview.isOk()).toBe(true);
  const path = join(cwd, "dist/cards/profile.svg");
  const previous = await readFile(path);
  const response = Response.json({
    ...graphqlSuccess,
    errors: [{ path: ["user", "repositories"], message: "Unavailable" }],
  });
  const result = await runRenderCommand([], {
    cwd,
    env: workflowEnv,
    transport: transportReturning(response),
  });

  expect(result._unsafeUnwrapErr()).toEqual({
    exitCode: 1,
    message: "languages: network",
  });
  expect(await readFile(path)).toEqual(previous);
});

test("returns exit 1 and cleans up after output errors", async () => {
  const cwd = await workspace();
  await writeFile(join(cwd, "blocked"), "file");
  const context = { cwd, env: {} };
  const args = ["--offline", "--out", "blocked"];
  const result = await runRenderCommand(args, context);
  expect(result._unsafeUnwrapErr().exitCode).toBe(1);

  const destination = join(cwd, "dist/cards");
  await mkdir(join(destination, "profile.svg"), { recursive: true });
  const selection = ["--offline", "--card", "profile"];
  const blocked = await runRenderCommand(selection, context);
  expect(blocked._unsafeUnwrapErr().exitCode).toBe(1);
  expect(await readdir(destination)).toEqual(["profile.svg"]);
});

test("exposes help and usage errors through Bun", async () => {
  const cwd = await workspace();
  const command = [process.execPath, "run", entry];
  const help = Bun.spawnSync([...command, "--help"], { cwd });
  expect(help.exitCode).toBe(0);
  expect(help.stdout.toString()).toContain("--offline");
  const missing = Bun.spawnSync(command, { cwd });
  expect(missing.exitCode).toBe(2);
  expect(missing.stderr.toString()).toContain("minestats.json");
});
