import { resolve } from "node:path";
import { okAsync } from "neverthrow";
import type { ResultAsync } from "neverthrow";
import { previewDates, previewSources } from "../cli/preview-fixtures";
import { renderCards } from "../cli/render-cards";
import {
  cardKinds,
  parseRenderOptions,
  selectCards,
} from "../cli/render-options";
import type { RenderConfig } from "../cli/render-options";
import { liveSources, readConfigFile, writeCards } from "./render-io";

const defaultConfigPath = "minestats.json";
const help = `Usage: bun run src/index.ts [options]

  --offline        Render the bundled fixtures
  --config <path>  Read card configuration from this JSON file
  --out <dir>      Write SVGs to this directory (default: dist/cards)
  --date <time>    Override the render date with an ISO UTC timestamp
  --card <kind>    Select a configured card (repeatable)
  -h, --help       Show this help

Live mode uses minestats.json unless you pass --config.
Available cards: ${cardKinds.join(", ")}
`;

interface CommandContext {
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
  readonly transport?: Parameters<typeof liveSources>[2];
}

interface CommandError {
  readonly exitCode: 1 | 2;
  readonly message: string;
}

function usageError(message: string): CommandError {
  return { exitCode: 2, message };
}

function renderError(message: string): CommandError {
  return { exitCode: 1, message };
}

function configForRun(
  cwd: string,
  explicitPath: string | undefined,
  offline: boolean,
): ResultAsync<RenderConfig, string> {
  if (offline && explicitPath === undefined) {
    return okAsync({ githubLogin: "", cards: [...cardKinds] });
  }

  const path = resolve(cwd, explicitPath ?? defaultConfigPath);
  return readConfigFile(path).mapErr((reason) => {
    if (reason === "missing" && explicitPath === undefined) {
      return "Live rendering requires --config <path> or minestats.json in the working directory.";
    }
    return `${path}: ${reason}`;
  });
}

export function runRenderCommand(
  args: ReadonlyArray<string>,
  { cwd, env, transport }: CommandContext,
  now = new Date(),
): ResultAsync<string | undefined, CommandError> {
  return parseRenderOptions(args)
    .mapErr(usageError)
    .asyncAndThen((options) => {
      if (options === "help") {
        return okAsync(help);
      }

      return configForRun(cwd, options.config, options.offline)
        .mapErr(usageError)
        .andThen(({ githubLogin, cards }) =>
          selectCards(cards, options.card)
            .mapErr(usageError)
            .map((kinds) => ({ githubLogin, kinds })),
        )
        .andThen(({ githubLogin, kinds }) => {
          const requests = kinds.map((kind) => ({
            kind,
            date:
              options.date ??
              (options.offline ? new Date(previewDates[kind]) : now),
          }));
          return options.offline
            ? renderCards(requests, previewSources).mapErr(renderError)
            : liveSources(githubLogin, env, transport)
                .mapErr(usageError)
                .asyncAndThen((sources) =>
                  renderCards(requests, sources).mapErr(renderError),
                );
        })
        .andThen((cards) =>
          writeCards(resolve(cwd, options.out), cards).mapErr(renderError),
        )
        .map(() => undefined);
    });
}
