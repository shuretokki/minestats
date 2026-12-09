type PhaseName =
  | "new"
  | "waxing crescent"
  | "first quarter"
  | "waxing gibbous"
  | "full"
  | "waning gibbous"
  | "last quarter"
  | "waning crescent";

export type MoonPhase = {
  readonly ageDays: number;
  readonly illumination: number;
  readonly phase: PhaseName;
};

const newMoonEpochMilliseconds = Date.parse("2000-01-06T18:14:00Z");
const meanSynodicMonthDays = 29_530_588_853e-9;
const millisecondsPerDay = 86_400_000;
const phaseNames: ReadonlyArray<PhaseName> = [
  "new",
  "waxing crescent",
  "first quarter",
  "waxing gibbous",
  "full",
  "waning gibbous",
  "last quarter",
  "waning crescent",
];

export function moonPhase(date: Date): MoonPhase {
  const daysSinceEpoch =
    (date.getTime() - newMoonEpochMilliseconds) / millisecondsPerDay;
  const cyclesSinceEpoch = daysSinceEpoch / meanSynodicMonthDays;
  const cycle = cyclesSinceEpoch - Math.floor(cyclesSinceEpoch);
  const phaseIndex = Math.round(cycle * phaseNames.length) % phaseNames.length;

  return {
    ageDays: cycle * meanSynodicMonthDays,
    illumination: (1 - Math.cos(2 * Math.PI * cycle)) / 2,
    phase: phaseNames[phaseIndex] ?? "new",
  };
}
