import { createModule } from "../core/module";
import type { createGithubSources } from "../sources/github";

type CalendarSource = ReturnType<typeof createGithubSources>["calendar"];

const millisecondsPerDay = 86_400_000;

function countStreaks(activeDates: Array<string>, today: string) {
  const todayTime = Date.parse(today);
  const yesterdayTime = todayTime - millisecondsPerDay;
  const dates = [...new Set(activeDates)].sort();
  let previousTime = Number.NEGATIVE_INFINITY;
  let run = 0;
  let current = 0;
  let longest = 0;

  for (const date of dates) {
    const time = Date.parse(date);
    if (time > todayTime) {
      break;
    }

    run = time - previousTime === millisecondsPerDay ? run + 1 : 1;
    longest = Math.max(longest, run);
    if (time === todayTime || time === yesterdayTime) {
      current = run;
    }
    previousTime = time;
  }

  return { current, longest };
}

export function createStreakModule(source: CalendarSource, today: string) {
  return createModule("streak", source, ({ weeks }) => {
    const days = weeks.flatMap(({ contributionDays }) => contributionDays);
    const activeDates = days
      .filter(({ contributionCount }) => contributionCount > 0)
      .map(({ date }) => date);
    return countStreaks(activeDates, today);
  });
}
