export type Season = "spring" | "summer" | "autumn" | "winter";
export type Hemisphere = "north" | "south";

type SeasonOptions = {
  readonly hemisphere?: Hemisphere;
};

const monthsPerYear = 12;
const monthsPerSeason = 3;
const meteorologicalSeasons: ReadonlyArray<Season> = [
  "winter",
  "spring",
  "summer",
  "autumn",
];

export function season(
  date: Date,
  { hemisphere = "north" }: SeasonOptions = {},
): Season {
  const monthsFromDecember = date.getUTCMonth() + 1;
  const hemisphereOffsetMonths = hemisphere === "south" ? monthsPerYear / 2 : 0;
  const month = (monthsFromDecember + hemisphereOffsetMonths) % monthsPerYear;
  return meteorologicalSeasons[Math.floor(month / monthsPerSeason)] ?? "winter";
}
