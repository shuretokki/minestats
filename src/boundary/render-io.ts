import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { err, fromThrowable, ok, okAsync, ResultAsync } from "neverthrow";
import type { RenderedCard } from "../cli/render-cards";
import { parseRenderConfig } from "../cli/render-options";
import { createGithubSources } from "../sources/github";

function readError(cause: unknown) {
  return typeof cause === "object" &&
    cause !== null &&
    "code" in cause &&
    cause.code === "ENOENT"
    ? "missing"
    : "unreadable";
}

const parseJson = fromThrowable(
  (text: string) => {
    const value: unknown = JSON.parse(text);
    return parseRenderConfig(value);
  },
  (): "invalid-json" => "invalid-json",
);

export function readConfigFile(path: string) {
  const read = () => readFile(path, "utf8");
  return ResultAsync.fromThrowable(read, readError)()
    .andThen(parseJson)
    .andThen((result) => result);
}

type Transport = Parameters<typeof createGithubSources>[0]["transport"];

export function liveSources(
  login: string,
  env: NodeJS.ProcessEnv,
  transport: Transport = fetch,
) {
  const token = env["MINESTATS_GITHUB_TOKEN"]?.trim();
  const workflowToken = env["GITHUB_TOKEN"]?.trim();
  const personal = token === "" ? undefined : token;
  const workflow = workflowToken === "" ? undefined : workflowToken;
  if (personal === undefined && workflow === undefined) {
    return err("Live mode needs MINESTATS_GITHUB_TOKEN or GITHUB_TOKEN.");
  }

  const credentials: Partial<Record<"token" | "workflowToken", string>> = {};
  if (personal !== undefined) {
    credentials.token = personal;
  }
  if (workflow !== undefined) {
    credentials.workflowToken = workflow;
  }
  return ok(createGithubSources({ login, transport, ...credentials }));
}

function publish(card: RenderedCard, directory: string) {
  return ResultAsync.fromThrowable(
    async () => {
      const temporary = join(directory, `.${card.kind}-${randomUUID()}.tmp`);
      const destination = join(directory, `${card.kind}.svg`);
      try {
        await writeFile(temporary, card.svg, { encoding: "utf8", flag: "wx" });
        await rename(temporary, destination);
      } finally {
        await rm(temporary, { force: true });
      }
    },
    () => `${card.kind}: could not write SVG in ${directory}.`,
  )();
}

export function writeCards(dir: string, cards: ReadonlyArray<RenderedCard>) {
  return ResultAsync.fromThrowable(
    () => mkdir(dir, { recursive: true }),
    () => `Could not create output directory ${dir}.`,
  )().andThen(() =>
    cards.reduce(
      (written, card) => written.andThen(() => publish(card, dir)),
      okAsync<void, string>(undefined),
    ),
  );
}
