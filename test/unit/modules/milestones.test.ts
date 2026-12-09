import { expect, test } from "bun:test";
import { okAsync } from "neverthrow";
import { createMilestonesModule } from "../../../src/modules/milestones";

const today = "2026-01-04";

function day(date: string, contributionCount = 1) {
  return { date, contributionCount, color: "#40c463" };
}

function calendar(contributionDays: Array<ReturnType<typeof day>>) {
  const totalContributions = contributionDays.reduce(
    (total, { contributionCount }) => total + contributionCount,
    0,
  );
  return {
    load: () => okAsync({ totalContributions, weeks: [{ contributionDays }] }),
  };
}

function streak(length: number, daysBeforeToday = 0) {
  return Array.from({ length }, (_, offset) => {
    const date = new Date(Date.UTC(2026, 0, 4 - daysBeforeToday - offset));
    return day(date.toISOString().slice(0, 10));
  });
}

function threshold(value: number | null, unit: string) {
  return value === null ? null : { value, label: `${value} ${unit}` };
}

type ThresholdCase = [
  target: number,
  before: number | null,
  after: number | null,
];

const streakCases: Array<ThresholdCase> = [
  [7, null, 30],
  [30, 7, 100],
  [100, 30, 365],
  [365, 100, null],
];

const contributionCases: Array<ThresholdCase> = [
  [100, null, 500],
  [500, 100, 1000],
  [1000, 500, 5000],
  [5000, 1000, 10_000],
  [10_000, 5000, null],
];

test.each(streakCases)(
  "reports both streak tiers around %i days",
  async (target, before, after) => {
    const cases: Array<ThresholdCase> = [
      [target - 1, before, target],
      [target, target, after],
      [target + 1, target, after],
    ];

    for (const [value, reached, next] of cases) {
      const progress = {
        value,
        reached: threshold(reached, "days"),
        next: threshold(next, "days"),
      };
      const module = createMilestonesModule(calendar(streak(value)), today);
      expect(await module.render()).toMatchObject({
        kind: "content",
        content: { currentStreak: progress, longestStreak: progress },
      });
    }
  },
);

test.each(contributionCases)(
  "reports the total tier around %i contributions",
  async (target, before, after) => {
    const cases: Array<ThresholdCase> = [
      [target - 1, before, target],
      [target, target, after],
      [target + 1, target, after],
    ];

    for (const [value, reached, next] of cases) {
      const source = calendar([day(today, value)]);
      const module = createMilestonesModule(source, today);
      expect(await module.render()).toMatchObject({
        kind: "content",
        content: {
          totalContributions: {
            value,
            reached: threshold(reached, "contributions"),
            next: threshold(next, "contributions"),
          },
        },
      });
    }
  },
);

test("shows the first targets for a zero calendar", async () => {
  const module = createMilestonesModule(calendar([day(today, 0)]), today);
  const streakProgress = {
    value: 0,
    reached: null,
    next: threshold(7, "days"),
  };
  expect(await module.render()).toEqual({
    kind: "content",
    content: {
      currentStreak: streakProgress,
      longestStreak: streakProgress,
      totalContributions: {
        value: 0,
        reached: null,
        next: threshold(100, "contributions"),
      },
    },
  });
});

test("keeps distinct streak tiers across repeated renders and day order", async () => {
  const days = [day(today), day("2026-01-03", 0), ...streak(7, 2)];
  const module = createMilestonesModule(calendar(days), today);
  const reversedCalendar = calendar([...days].reverse());
  const reordered = createMilestonesModule(reversedCalendar, today);

  const first = await module.render();
  expect(first).toEqual({
    kind: "content",
    content: {
      currentStreak: { value: 1, reached: null, next: threshold(7, "days") },
      longestStreak: {
        value: 7,
        reached: threshold(7, "days"),
        next: threshold(30, "days"),
      },
      totalContributions: {
        value: 8,
        reached: null,
        next: threshold(100, "contributions"),
      },
    },
  });
  expect(await module.render()).toEqual(first);
  expect(await reordered.render()).toEqual(first);
});
