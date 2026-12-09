import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";
import { countStreaks } from "./streak";

interface Threshold {
  readonly value: number;
  readonly label: string;
}

const streakThresholdsInDays: ReadonlyArray<Threshold> = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 100, label: "100 days" },
  { value: 365, label: "365 days" },
];

const contributionCountThresholds: ReadonlyArray<Threshold> = [
  { value: 100, label: "100 contributions" },
  { value: 500, label: "500 contributions" },
  { value: 1000, label: "1000 contributions" },
  { value: 5000, label: "5000 contributions" },
  { value: 10_000, label: "10000 contributions" },
];

function progress(value: number, thresholds: ReadonlyArray<Threshold>) {
  let reached: Threshold | null = null;
  for (const threshold of thresholds) {
    if (value < threshold.value) {
      return { value, reached, next: threshold };
    }
    reached = threshold;
  }
  return { value, reached, next: null };
}

export function createMilestonesModule(
  source: GithubSources["calendar"],
  today: string,
) {
  return createModule("milestones", source, ({ totalContributions, weeks }) => {
    const days = weeks.flatMap(({ contributionDays }) => contributionDays);
    const activeDates = days
      .filter(({ contributionCount }) => contributionCount > 0)
      .map(({ date }) => date);
    const { current, longest } = countStreaks(activeDates, today);

    return {
      currentStreak: progress(current, streakThresholdsInDays),
      longestStreak: progress(longest, streakThresholdsInDays),
      totalContributions: progress(
        totalContributions,
        contributionCountThresholds,
      ),
    };
  });
}
