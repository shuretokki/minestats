import { renderGlyphs } from "../glyphs/monocraft";
import { svgElement } from "../svg/builder";
import { generateTexture } from "../textures/blocks";
import type { VoxelArt } from "../voxels/isometric";
import type { worldPalette } from "./palette";

const widthPx = 495;
const heightPx = 195;
const insetPx = 18;
const gutterPx = 12;
const columnCount = 3;
const contentWidthPx = widthPx - 2 * insetPx;
const columnWidthPx =
  (contentWidthPx - (columnCount - 1) * gutterPx) / columnCount;

export const cardGrid = {
  insetPx,
  gutterPx,
  columnWidthPx,
  contentWidthPx,
  rightPx: widthPx - insetPx,
  bodyTopPx: 66,
};

export const cardAttributes = {
  width: widthPx,
  height: heightPx,
  viewBox: `0 0 ${widthPx} ${heightPx}`,
};

export const typeSizePx = { label: 18, display: 36 } as const;

const frameStrokePx = 2;
const frameRadiusPx = 8;
const headingBaselinePx = 40;
const dividerTopPx = 52;
const dividerHeightPx = 2;
const tileTopPx = 24;
const tileSizePx = 16;
const textureCellsPerSide = 16;
const isometricXScale = Math.sqrt(3);
const artTransformDecimalPlaces = 6;
const ellipsis = "...";

interface TextSlot {
  readonly x: number;
  readonly baselineY: number;
  readonly widthPx: number;
  readonly sizePx?: (typeof typeSizePx)[keyof typeof typeSizePx];
  readonly align?: "right";
}

export function glyphLine(text: string, slot: TextSlot, fill: string) {
  const sizePx = slot.sizePx ?? typeSizePx.label;
  const advancePx = renderGlyphs(" ", sizePx).width;
  const capacity = Math.floor(slot.widthPx / advancePx);
  let label = "";
  for (const character of text) {
    if (label.length === capacity) {
      label =
        label.slice(0, Math.max(0, capacity - ellipsis.length)) +
        ellipsis.slice(0, capacity);
      break;
    }
    label += /[ -~]/u.test(character) ? character : "?";
  }

  const x = slot.align === "right" ? slot.x - label.length * advancePx : slot.x;
  const { d } = renderGlyphs(label, sizePx, { x, baselineY: slot.baselineY });
  return { label, node: svgElement("path", { d, fill }) };
}

interface SquareSlot {
  readonly x: number;
  readonly y: number;
  readonly sizePx: number;
}

export function textureTile(
  seed: string,
  style: ReturnType<typeof worldPalette>["texture"],
  { x, y, sizePx }: SquareSlot,
) {
  const scale = sizePx / textureCellsPerSide;
  return generateTexture(seed, style).map(({ paths }) =>
    svgElement(
      "g",
      { transform: `translate(${x} ${y}) scale(${scale})` },
      paths.map(({ d, fill }) => svgElement("path", { d, fill })),
    ),
  );
}

export function voxelDecoration(
  { width, height, paths }: VoxelArt,
  { x, y, sizePx }: SquareSlot,
) {
  const scale = sizePx / Math.max(width * isometricXScale, height);
  const scaleX = scale * isometricXScale;
  const left = x + (sizePx - width * scaleX) / 2;
  const top = y + (sizePx - height * scale) / 2;
  const position = `${left.toFixed(artTransformDecimalPlaces)} ${top.toFixed(artTransformDecimalPlaces)}`;
  const size = `${scaleX.toFixed(artTransformDecimalPlaces)} ${scale.toFixed(artTransformDecimalPlaces)}`;
  return svgElement(
    "g",
    { transform: `translate(${position}) scale(${size})` },
    paths.map(({ d, fill }) => svgElement("path", { d, fill })),
  );
}

interface FrameText {
  readonly heading: string;
  readonly summary: string;
  readonly seed: string;
}

export function cardFrame(
  { heading, summary, seed }: FrameText,
  palette: ReturnType<typeof worldPalette>,
) {
  const tileX = cardGrid.rightPx - tileSizePx;
  const label = glyphLine(
    heading,
    {
      x: insetPx,
      baselineY: headingBaselinePx,
      widthPx: tileX - insetPx - gutterPx,
    },
    palette.text,
  );
  return textureTile(seed, palette.texture, {
    x: tileX,
    y: tileTopPx,
    sizePx: tileSizePx,
  }).map((tile) => [
    svgElement("title", {}, [`${label.label}. ${summary}`]),
    svgElement("rect", {
      x: frameStrokePx / 2,
      y: frameStrokePx / 2,
      width: widthPx - frameStrokePx,
      height: heightPx - frameStrokePx,
      rx: frameRadiusPx,
      fill: palette.background,
      stroke: palette.border,
      "stroke-width": frameStrokePx,
    }),
    svgElement("rect", {
      x: insetPx,
      y: dividerTopPx,
      width: contentWidthPx,
      height: dividerHeightPx,
      fill: palette.border,
    }),
    label.node,
    tile,
  ]);
}
