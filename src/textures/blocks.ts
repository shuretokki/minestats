import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { MAX_CARD_SVG_ELEMENTS } from "../svg/builder";

const SIZE = 16;
const MAX_PALETTE_COLORS = MAX_CARD_SVG_ELEMENTS - 1;
const UINT32_RANGE = 0x1_00_00_00_00;
const FNV_OFFSET = 0x81_1c_9d_c5;
const FNV_PRIME = 0x01_00_01_93;
const MULBERRY_STEP = 0x6d_2b_79_f5;

const STONE_PATCH_SIZE = 4;
const STONE_DETAIL_WEIGHT = 0.6;
const DIRT_DARK_BIAS = 2;
const GRASS_BLADE_HEIGHT = 2;
const WOOD_GRAIN_WEIGHT = 0.75;

type Noise = (x: number, y: number) => number;

const styles = {
  stone: {
    palette: ["#464851", "#585b67", "#6d717c", "#858997"],
    sample: (x: number, y: number, noise: Noise) => {
      const patchX = Math.floor(x / STONE_PATCH_SIZE);
      const patchY = Math.floor(y / STONE_PATCH_SIZE);
      return (
        STONE_DETAIL_WEIGHT * noise(x, y) +
        (1 - STONE_DETAIL_WEIGHT) * noise(patchX, patchY)
      );
    },
  },
  dirt: {
    palette: ["#513c43", "#694a46", "#835a4b", "#a16f55"],
    sample: (x: number, y: number, noise: Noise) =>
      noise(x, y) ** DIRT_DARK_BIAS,
  },
  grass: {
    palette: ["#314d49", "#446547", "#5b7c4c", "#789b5f"],
    sample: (x: number, y: number, noise: Noise) =>
      Math.max(noise(x, y), noise(x, y - (y % GRASS_BLADE_HEIGHT))),
  },
  wood: {
    palette: ["#523b3d", "#755449", "#986e53", "#bd906b"],
    sample: (x: number, y: number, noise: Noise) =>
      WOOD_GRAIN_WEIGHT * noise(0, y) + (1 - WOOD_GRAIN_WEIGHT) * noise(x, y),
  },
};

interface TexturePath {
  readonly d: string;
  readonly fill: string;
}

interface Texture {
  readonly grid: ReadonlyArray<ReadonlyArray<number>>;
  readonly paths: ReadonlyArray<TexturePath>;
}

export function generateTexture(
  seed: number | string,
  styleOrPalette: keyof typeof styles | ReadonlyArray<string>,
): Result<Texture, "invalid-palette-size"> {
  const { palette, sample } =
    typeof styleOrPalette === "string"
      ? styles[styleOrPalette]
      : { palette: styleOrPalette, sample: styles.stone.sample };
  if (palette.length === 0 || palette.length > MAX_PALETTE_COLORS) {
    return err("invalid-palette-size");
  }

  const random = mulberry32(hashSeed(seed));
  const samples = Array.from({ length: SIZE * SIZE }, random);
  const noise: Noise = (x, y) => samples[y * SIZE + x] ?? 0;
  const grid = Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) =>
      Math.floor(sample(x, y, noise) * palette.length),
    ),
  );

  return ok({ grid, paths: texturePaths(grid, palette) });
}

function hashSeed(seed: number | string): number {
  const text = `${typeof seed}:${seed}`;
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + MULBERRY_STEP) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

function texturePaths(
  grid: ReadonlyArray<ReadonlyArray<number>>,
  palette: ReadonlyArray<string>,
): Array<TexturePath> {
  const paths = new Map<number, string>();
  for (const [y, row] of grid.entries()) {
    let start = 0;
    for (const [x, index] of row.entries()) {
      const end = x + 1;
      if (row[end] === index) {
        continue;
      }
      const run = `M${start} ${y}H${end}V${y + 1}H${start}Z`;
      paths.set(index, `${paths.get(index) ?? ""}${run}`);
      start = end;
    }
  }

  return palette.flatMap((fill, index) => {
    const d = paths.get(index);
    return d === undefined ? [] : [{ d, fill }];
  });
}
