import { moonPhase } from "./moon-phase";
import type { MoonPhase } from "./moon-phase";
import { season } from "./season";
import type { Hemisphere, Season } from "./season";
import { timeOfDay } from "./time-of-day";
import type { TimeOfDay } from "./time-of-day";

export type WorldOptions = {
  readonly utcOffsetMinutes?: number;
  readonly hemisphere?: Hemisphere;
};

export type WorldState = {
  readonly timeOfDay: TimeOfDay;
  readonly season: Season;
  readonly moon: MoonPhase;
};

export function worldState(date: Date, options: WorldOptions = {}): WorldState {
  return {
    timeOfDay: timeOfDay(date, options),
    season: season(date, options),
    moon: moonPhase(date),
  };
}
