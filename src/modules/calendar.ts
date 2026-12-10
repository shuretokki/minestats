import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

const inactiveLevel = 0;
const lowestActiveLevel = 1;
const lowerQuartileLevel = 2;
const medianLevel = 3;
const maxLevel = 4;
const lowerQuartile = 0.25;
const median = 0.5;
const upperQuartile = 0.75;

function nearestRank(sortedCounts: ReadonlyArray<number>, percentile: number) {
  const rank = Math.ceil(percentile * sortedCounts.length);
  return sortedCounts[rank - 1] ?? Number.POSITIVE_INFINITY;
}

export function createCalendarModule(source: GithubSources["calendar"]) {
  return createModule("calendar", source, ({ weeks }) => {
    const sortedCounts = weeks
      .flatMap(({ contributionDays }) =>
        contributionDays.map(({ contributionCount }) => contributionCount),
      )
      .filter((count) => count >= 1)
      .sort((left, right) => left - right);
    const p25 = nearestRank(sortedCounts, lowerQuartile);
    const p50 = nearestRank(sortedCounts, median);
    const p75 = nearestRank(sortedCounts, upperQuartile);

    function levelFor(count: number) {
      if (count === 0) {
        return inactiveLevel;
      }
      if (count >= p75) {
        return maxLevel;
      }
      if (count >= p50) {
        return medianLevel;
      }
      if (count >= p25) {
        return lowerQuartileLevel;
      }
      return lowestActiveLevel;
    }

    return weeks.map(({ contributionDays }) =>
      contributionDays.map(({ date, contributionCount }) => ({
        date,
        count: contributionCount,
        level: levelFor(contributionCount),
      })),
    );
  });
}
