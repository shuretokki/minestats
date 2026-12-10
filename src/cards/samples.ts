import { ok } from "neverthrow";
import type { Result } from "neverthrow";
import type { Module } from "../core/module";
import type { createLanguagesModule } from "../modules/languages";
import type { createProfileModule } from "../modules/profile";
import type { createRepoStatsModule } from "../modules/repo-stats";
import { svgElement } from "../svg/builder";
import type { SvgChild } from "../svg/builder";
import type { VoxelArt } from "../voxels/isometric";
import type { WorldState } from "../world";
import {
  cardFrame,
  cardGrid,
  glyphLine,
  textureTile,
  typeSizePx,
  voxelDecoration,
} from "./layout";
import { worldPalette } from "./palette";

type Content<T> = T extends Module<infer Value> ? Value : never;
type Profile = Content<ReturnType<typeof createProfileModule>>;
type Languages = Content<ReturnType<typeof createLanguagesModule>>;
type RepoStats = Content<ReturnType<typeof createRepoStatsModule>>;
type Palette = ReturnType<typeof worldPalette>;

type CardContent =
  | { readonly kind: "profile"; readonly content: Profile }
  | { readonly kind: "languages"; readonly content: Languages }
  | {
      readonly kind: "repo-stats";
      readonly content: RepoStats;
      readonly decoration?: VoxelArt;
    };

interface CardBody {
  readonly summary: string;
  readonly children: ReadonlyArray<SvgChild>;
}

const headings = {
  profile: "Profile",
  languages: "Languages",
  "repo-stats": "Repo stats",
};

const avatarSizePx = 64;
const avatarTopPx = 74;
const nameBaselinePx = 110;
const loginBaselinePx = 140;

const barHeightPx = 12;
const swatchSizePx = 8;
const swatchGapPx = 8;
const swatchBaselineOffsetPx = 10;
const languageBaselinePx = 104;
const languageRowPitchPx = 23;
const percentWidthPx = 48;
const wholePercent = 100;

const metricBaselinePx = 106;
const metricLabelBaselinePx = 130;
const repoDecorationSizePx = 64;
const topRepoHeadingBaselinePx = 153;
const topRepoBaselinePx = 174;
const displayCountMaxCharacters = 6;
const compactCount = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function composeCard(card: CardContent, world: WorldState) {
  const palette = worldPalette(world);
  const body = cardBody(card, palette);
  return body.andThen(({ summary, children }) =>
    cardFrame(
      { heading: headings[card.kind], summary, seed: card.kind },
      palette,
    ).map((frame) => [...frame, ...children]),
  );
}

function cardBody(
  card: CardContent,
  palette: Palette,
): Result<CardBody, "invalid-palette-size"> {
  switch (card.kind) {
    case "profile":
      return profileBody(card.content, palette);
    case "languages":
      return ok(languagesBody(card.content, palette));
    case "repo-stats":
      return ok(repoStatsBody(card.content, palette, card.decoration));
  }
}

function profileBody({ name, login }: Profile, palette: Palette) {
  const x = cardGrid.insetPx + avatarSizePx + cardGrid.gutterPx;
  const widthPx = cardGrid.rightPx - x;
  const trimmedName = name.trim();
  const displayName = trimmedName === "" ? login : trimmedName;
  const nameLine = glyphLine(
    displayName === "" ? "No profile name" : displayName,
    { x, baselineY: nameBaselinePx, widthPx, sizePx: typeSizePx.display },
    palette.text,
  );
  const loginLine = glyphLine(
    login === "" ? "" : `@${login}`,
    { x, baselineY: loginBaselinePx, widthPx },
    palette.secondary,
  );
  return textureTile(login, "stone", {
    x: cardGrid.insetPx,
    y: avatarTopPx,
    sizePx: avatarSizePx,
  }).map((avatar) => ({
    summary: [nameLine.label, loginLine.label]
      .filter((label) => label !== "")
      .join(". "),
    children: [avatar, nameLine.node, loginLine.node],
  }));
}

function languageShares(languages: Languages, palette: Palette) {
  const named = languages.filter(
    ({ name, color, percent }) =>
      percent > 0 && (name !== "other" || color !== null),
  );
  const visible = named.slice(0, palette.series.length);
  const total = languages.reduce((sum, { percent }) => sum + percent, 0);
  const shown = visible.reduce((sum, { percent }) => sum + percent, 0);
  const shares = visible.map(({ name, percent }, index) => ({
    name,
    percent,
    fill: palette.series[index] ?? palette.other,
  }));
  if (total > shown) {
    shares.push({
      name: "Other",
      percent: total - shown,
      fill: palette.other,
    });
  }
  return shares;
}

function languagesBody(languages: Languages, palette: Palette) {
  const { insetPx, rightPx, contentWidthPx, bodyTopPx, gutterPx } = cardGrid;
  const shares = languageShares(languages, palette);
  if (shares.length === 0) {
    const message = glyphLine(
      "No languages reported",
      { x: insetPx, baselineY: languageBaselinePx, widthPx: contentWidthPx },
      palette.secondary,
    );
    return { summary: message.label, children: [message.node] };
  }

  let percentSoFar = 0;
  let previousEdge = insetPx;
  const segments = shares.map(({ percent, fill }) => {
    percentSoFar += percent;
    const edge =
      insetPx + Math.round((contentWidthPx * percentSoFar) / wholePercent);
    const segment = svgElement("rect", {
      x: previousEdge,
      y: bodyTopPx,
      width: edge - previousEdge,
      height: barHeightPx,
      fill,
    });
    previousEdge = edge;
    return segment;
  });
  const track = svgElement("rect", {
    x: insetPx,
    y: bodyTopPx,
    width: contentWidthPx,
    height: barHeightPx,
    fill: palette.border,
  });
  const labelX = insetPx + swatchSizePx + swatchGapPx;
  const labelWidthPx = rightPx - labelX - percentWidthPx - gutterPx;
  const rows = shares.map(({ name, percent, fill }, index) => {
    const baselineY = languageBaselinePx + languageRowPitchPx * index;
    const swatch = svgElement("rect", {
      x: insetPx,
      y: baselineY - swatchBaselineOffsetPx,
      width: swatchSizePx,
      height: swatchSizePx,
      fill,
    });
    const label = glyphLine(
      name,
      { x: labelX, baselineY, widthPx: labelWidthPx },
      palette.text,
    );
    const value = glyphLine(
      `${percent}%`,
      { x: rightPx, baselineY, widthPx: percentWidthPx, align: "right" },
      palette.secondary,
    );
    return {
      summary: `${label.label} ${value.label}`,
      children: [swatch, label.node, value.node],
    };
  });
  return {
    summary: rows.map(({ summary }) => summary).join(", "),
    children: [track, ...segments, ...rows.flatMap(({ children }) => children)],
  };
}

function formatCount(count: number) {
  const exact = String(count);
  if (exact.length <= displayCountMaxCharacters) {
    return exact;
  }
  const compact = compactCount.format(count);
  return compact.length <= displayCountMaxCharacters
    ? compact
    : count.toExponential(0);
}

function repoStatsBody(
  { repositoryCount, totalStars, topRepository }: RepoStats,
  palette: Palette,
  decoration: VoxelArt | undefined,
) {
  const { insetPx, rightPx, contentWidthPx } = cardGrid;
  const { columnWidthPx, gutterPx } = cardGrid;
  const metrics = [
    { label: "Repositories", count: repositoryCount },
    { label: "Total stars", count: totalStars },
  ].map(({ label, count }, index) => {
    const x = insetPx + index * (columnWidthPx + gutterPx);
    const value = glyphLine(
      formatCount(count),
      {
        x,
        baselineY: metricBaselinePx,
        widthPx: columnWidthPx,
        sizePx: typeSizePx.display,
      },
      palette.text,
    );
    const caption = glyphLine(
      label,
      { x, baselineY: metricLabelBaselinePx, widthPx: columnWidthPx },
      palette.secondary,
    );
    return {
      summary: `${caption.label} ${count}`,
      children: [value.node, caption.node],
    };
  });
  const summary = metrics.map((metric) => metric.summary).join(", ");
  const children: Array<SvgChild> = metrics.flatMap(
    (metric) => metric.children,
  );
  if (decoration !== undefined) {
    children.push(
      voxelDecoration(decoration, {
        x: rightPx - columnWidthPx,
        y: cardGrid.bodyTopPx,
        sizePx: repoDecorationSizePx,
      }),
    );
  }
  if (topRepository === null) {
    const empty = glyphLine(
      "No top repository reported",
      { x: insetPx, baselineY: topRepoBaselinePx, widthPx: contentWidthPx },
      palette.secondary,
    );
    return {
      summary: `${summary}. ${empty.label}`,
      children: [...children, empty.node],
    };
  }

  const heading = glyphLine(
    "Top repository",
    {
      x: insetPx,
      baselineY: topRepoHeadingBaselinePx,
      widthPx: contentWidthPx,
    },
    palette.secondary,
  );
  const repository = glyphLine(
    topRepository.name,
    {
      x: insetPx,
      baselineY: topRepoBaselinePx,
      widthPx: contentWidthPx - columnWidthPx - gutterPx,
    },
    palette.text,
  );
  const starLabel = topRepository.stars === 1 ? "star" : "stars";
  const stars = glyphLine(
    `${formatCount(topRepository.stars)} ${starLabel}`,
    {
      x: rightPx,
      baselineY: topRepoBaselinePx,
      widthPx: columnWidthPx,
      align: "right",
    },
    palette.secondary,
  );
  const topSummary = `${repository.label}, ${topRepository.stars} ${starLabel}`;
  return {
    summary: `${summary}. ${heading.label} ${topSummary}`,
    children: [...children, heading.node, repository.node, stars.node],
  };
}
