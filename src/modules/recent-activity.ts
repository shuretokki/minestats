import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

const maxEventsPerProfileCard = 5;

const eventLabels = new Map<string, string>([
  ["PushEvent", "Push"],
  ["PullRequestEvent", "Pull request"],
  ["IssuesEvent", "Issue"],
  ["WatchEvent", "Star"],
  ["ForkEvent", "Fork"],
  ["CreateEvent", "Create"],
  ["ReleaseEvent", "Release"],
]);

function fractionalSeconds(at: string) {
  const [, fraction = ""] = at.split(".");
  return fraction.replace(/0*(?:Z|[+-]\d{2}:\d{2})$/u, "");
}

export function createRecentActivityModule(source: GithubSources["activity"]) {
  return createModule("recent-activity", source, (events) => {
    const datedEvents = events.flatMap(({ id, type, repo, created_at }) =>
      created_at === null
        ? []
        : [{ id, type, repository: repo.name, at: created_at }],
    );
    return datedEvents
      .sort((left, right) => {
        const timeOrder =
          Date.parse(right.at) - Date.parse(left.at) ||
          fractionalSeconds(right.at).localeCompare(
            fractionalSeconds(left.at),
            "en",
          );
        if (timeOrder !== 0) {
          return timeOrder;
        }
        if (left.id === right.id) {
          return 0;
        }
        return left.id < right.id ? 1 : -1;
      })
      .slice(0, maxEventsPerProfileCard)
      .map(({ id, type, repository, at }) => ({
        id,
        kind: type === null ? "unknown" : (eventLabels.get(type) ?? type),
        repository,
        at,
      }));
  });
}
