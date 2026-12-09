import { createModule } from "../core/module";
import type { createGithubSources } from "../sources/github";

type CalendarSource = ReturnType<typeof createGithubSources>["calendar"];

const maxLevel = 4;

export function createCalendarModule(source: CalendarSource) {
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
