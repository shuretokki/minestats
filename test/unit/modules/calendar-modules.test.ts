import { expect, mock, test } from "bun:test";
import { okAsync } from "neverthrow";
import { createCalendarModule } from "../../../src/modules/calendar";
import { createMilestonesModule } from "../../../src/modules/milestones";
import { createStreakModule } from "../../../src/modules/streak";
import { createTotalsModule } from "../../../src/modules/totals";
import { createGithubSources } from "../../../src/sources/github";
import graphqlSuccess from "../../fixtures/github/graphql-success.json";

const login = "octocat-test";
const fixtureDate = "2026-01-04";

test("renders calendar modules from the GitHub GraphQL fixture", async () => {
  const transport = mock(() => Promise.resolve(Response.json(graphqlSuccess)));
  const { calendar } = createGithubSources({
    login,
    token: "fixture-pat",
    transport,
  });

  expect(await createCalendarModule(calendar).render()).toEqual({
    kind: "content",
    content: [[{ date: fixtureDate, count: 2, level: 4 }]],
  });
  expect(await createStreakModule(calendar, fixtureDate).render()).toEqual({
    kind: "content",
    content: { current: 1, longest: 1 },
  });
  expect(await createTotalsModule(calendar).render()).toEqual({
    kind: "content",
    content: {
      totalContributions: 2,
      activeDays: 1,
      busiestDay: { date: fixtureDate, count: 2 },
    },
  });
  expect(await createMilestonesModule(calendar, fixtureDate).render()).toEqual({
    kind: "content",
    content: {
      currentStreak: {
        value: 1,
        reached: null,
        next: { value: 7, label: "7 days" },
      },
      longestStreak: {
        value: 1,
        reached: null,
        next: { value: 7, label: "7 days" },
      },
      totalContributions: {
        value: 2,
        reached: null,
        next: { value: 100, label: "100 contributions" },
      },
    },
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("renders a missing-token placeholder for each module", async () => {
  const transport = mock(() => Promise.resolve(Response.json(graphqlSuccess)));
  const { calendar } = createGithubSources({ login, transport });
  const modules = [
    createCalendarModule(calendar),
    createStreakModule(calendar, fixtureDate),
    createTotalsModule(calendar),
    createMilestonesModule(calendar, fixtureDate),
  ];

  for (const module of modules) {
    expect(await module.render()).toEqual({
      kind: "placeholder",
      reason: "missing-token",
    });
  }
  expect(transport).not.toHaveBeenCalled();
});

type Day = readonly [date: string, count: number];
type Week = Array<Day>;

function calendarSource(totalContributions: number, ...weeks: Array<Week>) {
  return {
    load: () =>
      okAsync({
        totalContributions,
        weeks: weeks.map((days) => ({
          contributionDays: days.map(([date, contributionCount]) => ({
            date,
            contributionCount,
            color: "#40c463",
          })),
        })),
      }),
  };
}

test("assigns level zero to every day without contributions", async () => {
  const source = calendarSource(0, [["2026-01-03", 0]], [[fixtureDate, 0]]);

  expect(await createCalendarModule(source).render()).toEqual({
    kind: "content",
    content: [
      [{ date: "2026-01-03", count: 0, level: 0 }],
      [{ date: fixtureDate, count: 0, level: 0 }],
    ],
  });
});

test.each([1, 8])(
  "assigns level four to a lone day with count %i",
  async (count) => {
    const source = calendarSource(
      count,
      [["2026-01-03", 0]],
      [[fixtureDate, count]],
    );

    expect(await createCalendarModule(source).render()).toEqual({
      kind: "content",
      content: [
        [{ date: "2026-01-03", count: 0, level: 0 }],
        [{ date: fixtureDate, count, level: 4 }],
      ],
    });
  },
);

test("assigns level four to every active day when counts are uniform", async () => {
  const source = calendarSource(
    6,
    [["2026-01-03", 2]],
    [
      [fixtureDate, 2],
      ["2026-01-05", 0],
      ["2026-01-06", 2],
    ],
  );

  expect(await createCalendarModule(source).render()).toEqual({
    kind: "content",
    content: [
      [{ date: "2026-01-03", count: 2, level: 4 }],
      [
        { date: fixtureDate, count: 2, level: 4 },
        { date: "2026-01-05", count: 0, level: 0 },
        { date: "2026-01-06", count: 2, level: 4 },
      ],
    ],
  });
});

test("uses the full range for quartile cutoffs and preserves week and day order", async () => {
  const source = calendarSource(
    116,
    [["2026-01-11", 0]],
    [
      ["2026-01-01", 80],
      ["2026-01-03", 5],
      ["2026-01-02", 2],
    ],
    [
      [fixtureDate, 7],
      ["2026-01-05", 0],
      ["2026-01-06", 1],
      ["2026-01-07", 4],
      ["2026-01-08", 8],
      ["2026-01-09", 6],
      ["2026-01-10", 3],
    ],
  );

  expect(await createCalendarModule(source).render()).toEqual({
    kind: "content",
    content: [
      [{ date: "2026-01-11", count: 0, level: 0 }],
      [
        { date: "2026-01-01", count: 80, level: 4 },
        { date: "2026-01-03", count: 5, level: 3 },
        { date: "2026-01-02", count: 2, level: 1 },
      ],
      [
        { date: fixtureDate, count: 7, level: 4 },
        { date: "2026-01-05", count: 0, level: 0 },
        { date: "2026-01-06", count: 1, level: 1 },
        { date: "2026-01-07", count: 4, level: 2 },
        { date: "2026-01-08", count: 8, level: 4 },
        { date: "2026-01-09", count: 6, level: 3 },
        { date: "2026-01-10", count: 3, level: 2 },
      ],
    ],
  });
});

test("counts active days and keeps the first busiest day on a tie", async () => {
  const source = calendarSource(
    15,
    [["2026-01-03", 3]],
    [
      [fixtureDate, 6],
      ["2026-01-05", 0],
      ["2026-01-06", 6],
    ],
  );

  expect(await createTotalsModule(source).render()).toEqual({
    kind: "content",
    content: {
      totalContributions: 15,
      activeDays: 3,
      busiestDay: { date: fixtureDate, count: 6 },
    },
  });
});

test("has no busiest day without contributions", async () => {
  const source = calendarSource(0, [[fixtureDate, 0]]);

  expect(await createTotalsModule(source).render()).toEqual({
    kind: "content",
    content: { totalContributions: 0, activeDays: 0, busiestDay: null },
  });
});

const streakCases: Array<{
  name: string;
  today: string;
  days: Array<Day>;
  current: number;
  longest: number;
}> = [
  {
    name: "crosses a month boundary",
    today: "2026-04-01",
    days: [
      ["2026-03-31", 1],
      ["2026-04-01", 2],
    ],
    current: 2,
    longest: 2,
  },
  {
    name: "crosses a year boundary",
    today: "2026-01-01",
    days: [
      ["2025-12-31", 1],
      ["2026-01-01", 2],
    ],
    current: 2,
    longest: 2,
  },
  {
    name: "breaks a run on a zero-count day before today",
    today: fixtureDate,
    days: [
      ["2026-01-02", 1],
      ["2026-01-03", 0],
      [fixtureDate, 1],
    ],
    current: 1,
    longest: 1,
  },
  {
    name: "returns zero for an all-empty calendar",
    today: fixtureDate,
    days: [
      ["2026-01-03", 0],
      [fixtureDate, 0],
    ],
    current: 0,
    longest: 0,
  },
  {
    name: "keeps yesterday's run when today is empty",
    today: fixtureDate,
    days: [
      ["2026-01-02", 1],
      ["2026-01-03", 1],
      [fixtureDate, 0],
    ],
    current: 2,
    longest: 2,
  },
  {
    name: "keeps an earlier run as the longest",
    today: fixtureDate,
    days: [
      ["2026-01-01", 1],
      ["2026-01-02", 1],
      [fixtureDate, 1],
    ],
    current: 1,
    longest: 2,
  },
  {
    name: "returns no current run when today and yesterday are inactive",
    today: fixtureDate,
    days: [
      ["2026-01-02", 1],
      ["2026-01-05", 1],
      ["2026-01-06", 1],
    ],
    current: 0,
    longest: 1,
  },
];

test.each(streakCases)(
  "streak $name",
  async ({ today, days, current, longest }) => {
    const totalContributions = days.reduce((sum, [, count]) => sum + count, 0);
    const source = calendarSource(totalContributions, days);

    expect(await createStreakModule(source, today).render()).toEqual({
      kind: "content",
      content: { current, longest },
    });
  },
);
