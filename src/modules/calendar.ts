import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

const maxLevel = 4;

export function createCalendarModule(source: GithubSources["calendar"]) {
  return createModule("calendar", source, ({ weeks }) =>
    weeks.map(({ contributionDays }) =>
      contributionDays.map(({ date, contributionCount }) => ({
        date,
        count: contributionCount,
        level: Math.min(contributionCount, maxLevel),
      })),
    ),
  );
}
