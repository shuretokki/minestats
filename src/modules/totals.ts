import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

export function createTotalsModule(source: GithubSources["calendar"]) {
  return createModule("totals", source, ({ totalContributions, weeks }) => {
    const days = weeks.flatMap(({ contributionDays }) => contributionDays);
    let activeDays = 0;
    let busiestDay: { date: string; count: number } | null = null;

    for (const { date, contributionCount } of days) {
      if (contributionCount === 0) {
        continue;
      }

      activeDays += 1;
      if (busiestDay === null || contributionCount > busiestDay.count) {
        busiestDay = { date, count: contributionCount };
      }
    }

    return { totalContributions, activeDays, busiestDay };
  });
}
