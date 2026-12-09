import { errAsync } from "neverthrow";
import type { z } from "zod";
import type { Source } from "../../core/source";
import { loadActivity } from "./activity";
import type { GithubActivity } from "./activity";
import {
  calendar,
  loadGraphql,
  profile,
  repositories,
  select,
} from "./graphql";
import type { GithubOptions } from "./request";

interface GithubSources {
  readonly profile: Source<z.infer<typeof profile>>;
  readonly repositories: Source<z.infer<typeof repositories>["repositories"]>;
  readonly calendar: Source<
    z.infer<typeof calendar>["contributionsCollection"]["contributionCalendar"]
  >;
  readonly activity: Source<GithubActivity>;
}

export function createGithubSources(options: GithubOptions): GithubSources {
  let graphql: ReturnType<typeof loadGraphql> | undefined;
  let activity: ReturnType<typeof loadActivity> | undefined;
  const load = () => (graphql ??= loadGraphql(options));

  return {
    profile: {
      load: () => load().andThen((body) => select(body, "profile", profile)),
    },
    repositories: {
      load: () =>
        load()
          .andThen((body) => select(body, "repositories", repositories))
          .map((user) => user.repositories),
    },
    calendar: {
      load: () =>
        options.token === undefined
          ? errAsync("missing-token")
          : load()
              .andThen((body) => select(body, "calendar", calendar))
              .map((user) => user.contributionsCollection.contributionCalendar),
    },
    activity: { load: () => (activity ??= loadActivity(options)) },
  };
}
