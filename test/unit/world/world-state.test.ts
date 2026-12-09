import { expect, test } from "bun:test";
import { worldState } from "../../../src/world";
import type { WorldOptions, WorldState } from "../../../src/world";
import { moonPhase } from "../../../src/world/moon-phase";
import { season } from "../../../src/world/season";
import { timeOfDay } from "../../../src/world/time-of-day";

const timeBands: Array<{
  hour: number;
  before: WorldState["timeOfDay"];
  after: WorldState["timeOfDay"];
}> = [
  { hour: 5, before: "night", after: "dawn" },
  { hour: 7, before: "dawn", after: "day" },
  { hour: 18, before: "day", after: "dusk" },
  { hour: 20, before: "dusk", after: "night" },
];

test.each(timeBands)("changes from $before to $after at $hour:00", (band) => {
  const { hour, before, after } = band;
  const boundary = Date.UTC(2024, 1, 29, hour);
  expect(timeOfDay(new Date(boundary - 1))).toBe(before);
  expect(timeOfDay(new Date(boundary))).toBe(after);
  expect(timeOfDay(new Date(boundary + 1))).toBe(after);
});

test("uses a fractional-hour UTC offset across midnight", () => {
  const date = new Date("2024-02-28T23:45:00Z");
  expect(timeOfDay(date)).toBe("night");
  expect(timeOfDay(date, { utcOffsetMinutes: 330 })).toBe("dawn");
});

const seasonDates: Array<{
  date: string;
  north: WorldState["season"];
  south: WorldState["season"];
}> = [
  { date: "2023-02-28", north: "winter", south: "summer" },
  { date: "2023-03-01", north: "spring", south: "autumn" },
  { date: "2024-02-29", north: "winter", south: "summer" },
  { date: "2024-05-31", north: "spring", south: "autumn" },
  { date: "2024-06-01", north: "summer", south: "winter" },
  { date: "2024-08-31", north: "summer", south: "winter" },
  { date: "2024-09-01", north: "autumn", south: "spring" },
  { date: "2024-11-30", north: "autumn", south: "spring" },
  { date: "2024-12-01", north: "winter", south: "summer" },
];

test.each(seasonDates)("returns $north and $south on $date", (fixture) => {
  const { date, north, south } = fixture;
  const instant = new Date(date);
  expect(season(instant)).toBe(north);
  expect(season(instant, { hemisphere: "south" })).toBe(south);
});

const moonEvents: Array<{
  date: string;
  phase: WorldState["moon"]["phase"];
  ageDays: number;
  illumination: number;
}> = [
  { date: "2000-01-06T18:14:00Z", phase: "new", ageDays: 0, illumination: 0 },
  { date: "2024-12-01T06:21:00Z", phase: "new", ageDays: 0, illumination: 0 },
  {
    date: "2024-12-15T09:02:00Z",
    phase: "full",
    ageDays: 14.11,
    illumination: 1,
  },
];

test.each(moonEvents)("matches the $phase moon event at $date", (event) => {
  const moon = moonPhase(new Date(event.date));
  expect(moon.phase).toBe(event.phase);
  expect(Math.abs(moon.ageDays - event.ageDays)).toBeLessThanOrEqual(1);
  expect(Math.abs(moon.illumination - event.illumination)).toBeLessThan(0.01);
});

test("reaches all eight moon phases in order within one cycle", () => {
  const epoch = Date.parse("2000-01-06T18:14:00Z");
  const millisecondsPerDay = 86_400_000;
  const sampleDays = [0, 4, 7, 11, 15, 18, 22, 26, 29];
  const phases = sampleDays.map(
    (day) => moonPhase(new Date(epoch + day * millisecondsPerDay)).phase,
  );

  expect(phases).toEqual([
    "new",
    "waxing crescent",
    "first quarter",
    "waxing gibbous",
    "full",
    "waning gibbous",
    "last quarter",
    "waning crescent",
    "new",
  ]);
});

test("wraps the moon age for a date before the epoch", () => {
  const moon = moonPhase(new Date("2000-01-05T18:14:00Z"));
  expect(moon.ageDays).toBeCloseTo(28.53, 2);
  expect(moon.phase).toBe("new");
});

test("returns the same world state for the same date and options", () => {
  const date = new Date("2024-02-29T23:45:00Z");
  const options: WorldOptions = { utcOffsetMinutes: 330, hemisphere: "south" };
  const state: WorldState = worldState(date, options);

  expect(state).toEqual({
    timeOfDay: "dawn",
    season: "summer",
    moon: moonPhase(date),
  });
  expect(worldState(new Date(date), { ...options })).toEqual(state);
  expect(worldState(date)).toEqual({
    timeOfDay: "night",
    season: "winter",
    moon: state.moon,
  });
});
