import { expect, test } from "bun:test";
import { err } from "neverthrow";
import {
  buildSvg,
  MAX_CARD_SVG_ELEMENTS,
  svgElement,
} from "../../../src/svg/builder";
import { generateTexture } from "../../../src/textures/blocks";

const SIZE = 16;
const PALETTE = ["#252638", "#50516a", "#777a91"];

test.each([42, "card"])("repeats the texture for seed %s", (seed) => {
  const texture = generateTexture(seed, PALETTE)._unsafeUnwrap();

  expect(generateTexture(seed, PALETTE)._unsafeUnwrap()).toEqual(texture);
});

test("changes the grid when the seed changes", () => {
  const first = generateTexture(42, PALETTE)._unsafeUnwrap();
  const second = generateTexture(43, PALETTE)._unsafeUnwrap();
  const stringSeed = generateTexture("42", PALETTE)._unsafeUnwrap();

  expect(second.grid).not.toEqual(first.grid);
  expect(stringSeed.grid).not.toEqual(first.grid);
});

test("fills every cell in the 16 by 16 grid with a palette index", () => {
  const { grid } = generateTexture("card", PALETTE)._unsafeUnwrap();

  expect(grid).toHaveLength(SIZE);
  for (const row of grid) {
    expect(row).toHaveLength(SIZE);
    for (const index of row) {
      expect(Number.isInteger(index)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(PALETTE.length);
    }
  }
});

test("merges each solid row into a single run in the color path", () => {
  const fill = "#50516a";
  const { paths } = generateTexture(0, [fill])._unsafeUnwrap();
  const d = Array.from(
    { length: SIZE },
    (_, y) => `M0 ${y}H${SIZE}V${y + 1}H0Z`,
  ).join("");

  expect(paths).toEqual([{ d, fill }]);
});

test("rejects empty palettes and palettes above the path budget", () => {
  const oversized = Array.from({ length: MAX_CARD_SVG_ELEMENTS }, () => "#fff");

  expect(generateTexture(0, [])).toEqual(err("invalid-palette-size"));
  expect(generateTexture(0, oversized)).toEqual(err("invalid-palette-size"));
});

const styles = ["stone", "dirt", "grass", "wood"] satisfies Array<
  Parameters<typeof generateTexture>[1]
>;

test.each(styles)(
  "renders %s as four paths within the card limits",
  (style) => {
    const { paths } = generateTexture("card", style)._unsafeUnwrap();

    expect(paths).toHaveLength(4);
    expect(paths.length + 1).toBeLessThanOrEqual(MAX_CARD_SVG_ELEMENTS);
    const children = paths.map((attributes) => svgElement("path", attributes));
    const svg = buildSvg({ viewBox: `0 0 ${SIZE} ${SIZE}` }, children);
    expect(svg.isOk()).toBe(true);
  },
);
