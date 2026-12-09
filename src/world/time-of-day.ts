export type TimeOfDay = "dawn" | "day" | "dusk" | "night";

type TimeOfDayOptions = {
  readonly utcOffsetMinutes?: number;
};

const millisecondsPerMinute = 60_000;
const dawnPaletteStartHour = 5;
const dayPaletteStartHour = 7;
const duskPaletteStartHour = 18;
const nightPaletteStartHour = 20;

export function timeOfDay(
  date: Date,
  { utcOffsetMinutes = 0 }: TimeOfDayOptions = {},
): TimeOfDay {
  const localTime = new Date(
    date.getTime() + utcOffsetMinutes * millisecondsPerMinute,
  );
  const hour = localTime.getUTCHours();

  if (hour < dawnPaletteStartHour || hour >= nightPaletteStartHour) {
    return "night";
  }
  if (hour < dayPaletteStartHour) {
    return "dawn";
  }
  if (hour < duskPaletteStartHour) {
    return "day";
  }
  return "dusk";
}
