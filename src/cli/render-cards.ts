import { err, fromThrowable, ok, ResultAsync } from "neverthrow";
import { cardAttributes } from "../cards/layout";
import { composeCard } from "../cards/samples";
import type { Module } from "../core/module";
import type { GithubSources } from "../modules/github-sources";
import { createLanguagesModule } from "../modules/languages";
import { createProfileModule } from "../modules/profile";
import { createRepoStatsModule } from "../modules/repo-stats";
import { buildSvg } from "../svg/builder";
import { worldState } from "../world";
import type { CardKind } from "./render-options";

type Card = Parameters<typeof composeCard>[0];
type CardSources = Pick<GithubSources, "profile" | "repositories">;

interface CardRequest {
  readonly kind: CardKind;
  readonly date: Date;
}

export interface RenderedCard {
  readonly kind: CardKind;
  readonly svg: string;
}

const moduleFailure = () => "module failed";

function content<T>(module: Module<T>): ResultAsync<T, string> {
  const invoke = ResultAsync.fromThrowable(module.render, moduleFailure);
  return invoke().andThen((output) =>
    output.kind === "content" ? ok(output.content) : err(output.reason),
  );
}

function load(kind: CardKind, sources: CardSources): ResultAsync<Card, string> {
  const { profile, repositories } = sources;
  switch (kind) {
    case "profile":
      return content(createProfileModule(profile)).map((value) => ({
        kind,
        content: value,
      }));
    case "languages":
      return content(createLanguagesModule(repositories)).map((value) => ({
        kind,
        content: value,
      }));
    case "repo-stats":
      return content(createRepoStatsModule(repositories)).map((value) => ({
        kind,
        content: value,
      }));
  }
}

const serialize = fromThrowable(
  (card: Card, date: Date) =>
    composeCard(card, worldState(date)).andThen((children) =>
      buildSvg(cardAttributes, children).mapErr(({ kind }) => kind),
    ),
  () => "SVG serialization failed",
);

export function renderCards(
  requests: ReadonlyArray<CardRequest>,
  sources: CardSources,
): ResultAsync<Array<RenderedCard>, string> {
  return ResultAsync.combine(
    requests.map(({ kind, date }) =>
      load(kind, sources)
        .andThen((card) => serialize(card, date).andThen((result) => result))
        .map((svg) => ({ kind, svg }))
        .mapErr((reason) => `${kind}: ${reason}`),
    ),
  );
}
