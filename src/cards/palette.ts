import type { WorldState } from "../world";

const fills = {
  dawn: {
    spring: "#443d4b",
    summer: "#4b3c43",
    autumn: "#4d3934",
    winter: "#414052",
  },
  day: {
    spring: "#354b42",
    summer: "#384651",
    autumn: "#4b4035",
    winter: "#354651",
  },
  dusk: {
    spring: "#393745",
    summer: "#433443",
    autumn: "#49342d",
    winter: "#32364c",
  },
  night: {
    spring: "#222f2d",
    summer: "#232c3d",
    autumn: "#302823",
    winter: "#202938",
  },
} satisfies Record<
  WorldState["timeOfDay"],
  Record<WorldState["season"], string>
>;

const textures = {
  dawn: "dirt",
  day: "grass",
  dusk: "wood",
  night: "stone",
} as const;

export function worldPalette({ timeOfDay, season }: WorldState) {
  return {
    background: fills[timeOfDay][season],
    text: "#f6f2e9",
    secondary: "#d0d8e4",
    border: "#778798",
    series: ["#90d4a2", "#a9c8ff", "#ffd28a"] as const,
    other: "#afb8c5",
    texture: textures[timeOfDay],
  };
}
