import { expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { readVoxelArt } from "../../../src/boundary/read-voxel-art";
import { cardAttributes } from "../../../src/cards/layout";
import { worldPalette } from "../../../src/cards/palette";
import { composeCard } from "../../../src/cards/samples";
import { renderGlyphs } from "../../../src/glyphs/monocraft";
import {
  buildSvg,
  MAX_CARD_SVG_BYTES,
  MAX_CARD_SVG_ELEMENTS,
} from "../../../src/svg/builder";
import { worldState } from "../../../src/world";
import { sampleCards } from "./fixtures";

type Card = Parameters<typeof composeCard>[0];

const world = worldState(new Date("2026-07-12T12:00:00Z"));
const encoder = new TextEncoder();
const bytesPerKibibyte = 1024;
const limits = {
  profile: { elements: 17, bytes: 25 * bytesPerKibibyte },
  languages: { elements: 27, bytes: 48 * bytesPerKibibyte },
  "repo-stats": { elements: 17, bytes: 32 * bytesPerKibibyte },
};

function render(card: Card, state = world) {
  return buildSvg(
    cardAttributes,
    composeCard(card, state)._unsafeUnwrap(),
  )._unsafeUnwrap();
}

function expectWithinBudget(card: Card, svg: string) {
  const elements = [...svg.matchAll(/<[a-z][a-z0-9]*/giu)].length;
  const bytes = encoder.encode(svg).byteLength;
  const limit = limits[card.kind];
  expect(elements).toBeLessThanOrEqual(limit.elements);
  expect(elements).toBeLessThan(MAX_CARD_SVG_ELEMENTS);
  expect(bytes).toBeLessThanOrEqual(limit.bytes);
  expect(bytes).toBeLessThan(MAX_CARD_SVG_BYTES);
}

test("renders each offline module fixture with its content and world fill", async () => {
  const expected = {
    profile: {
      title: "Profile. Octocat. @octocat-test",
      fill: "#384651",
      glyphs: renderGlyphs("Octocat", 36, { x: 94, baselineY: 110 }).d,
    },
    languages: {
      title: "Languages. TypeScript 48%, Rust 30%, Go 21%, Other 1%",
      fill: "#49342d",
      glyphs: renderGlyphs("1%", 18, { x: 453, baselineY: 173 }).d,
    },
    "repo-stats": {
      title:
        "Repo stats. Repositories 3, Total stars 12. Top repository sample, 7 stars",
      fill: "#202938",
      glyphs: renderGlyphs("sample", 18, { x: 18, baselineY: 174 }).d,
    },
  };
  for (const { card, date } of await sampleCards()) {
    const state = worldState(new Date(date));
    const svg = render(card, state);
    expect(svg).toContain('width="495" height="195" viewBox="0 0 495 195"');
    expect(svg).toContain(`<title>${expected[card.kind].title}</title>`);
    expect(svg).toContain(`fill="${expected[card.kind].fill}"`);
    expect(svg).toContain(`d="${expected[card.kind].glyphs}"`);
    expect(svg).not.toMatch(/\bhref=|<image\b|https:/u);
    expectWithinBudget(card, svg);
  }
});

async function regenerate() {
  const samples = await sampleCards();
  return samples.map(({ card, date }) =>
    encoder.encode(render(card, worldState(new Date(date)))),
  );
}

test("regenerates byte-identical output from a fresh load of each fixture", async () => {
  expect(await regenerate()).toEqual(await regenerate());
});

test("renders fixture art in the third repo-stats column with repeatable bytes", async () => {
  const sample = (await sampleCards()).find(
    ({ card }) => card.kind === "repo-stats",
  );
  if (sample?.card.kind !== "repo-stats") {
    throw new Error("Missing repo-stats fixture");
  }
  const { card, date } = sample;
  const state = worldState(new Date(date));
  const path = fileURLToPath(
    new URL("../../fixtures/voxels/two-colors.bbmodel", import.meta.url),
  );
  const first = (await readVoxelArt(path))._unsafeUnwrap();
  const second = (await readVoxelArt(path))._unsafeUnwrap();
  const svg = render({ ...card, decoration: first }, state);
  const undecorated = render(card, state);
  const elements = /<[a-z][a-z0-9]*/giu;
  const elementCount = [...svg.matchAll(elements)].length;
  const existingElements = [...undecorated.matchAll(elements)].length;
  const bytes = encoder.encode(svg);

  expect(svg).toContain('transform="translate(332.000000 ');
  expect(svg).toContain('fill="#995566"');
  expect(svg).not.toMatch(/<image\b|\bhref=|https:|data:/u);
  expect(elementCount - existingElements).toBe(first.paths.length + 1);
  expect(elementCount - existingElements).toBeLessThanOrEqual(25);
  expect(elementCount).toBeLessThanOrEqual(MAX_CARD_SVG_ELEMENTS);
  expect(bytes.byteLength).toBeLessThanOrEqual(MAX_CARD_SVG_BYTES);
  expect(bytes).toEqual(
    encoder.encode(render({ ...card, decoration: second }, state)),
  );
});

test("bounds long profile strings, language lists, and repository names and counts", () => {
  const longLabel = `x${"<".repeat(10_000)}🙂`;
  const largestCount = Number.MAX_SAFE_INTEGER;
  const cards = [
    {
      kind: "profile",
      content: {
        name: longLabel,
        login: longLabel,
        avatarUrl: "https://example.com/avatar",
        url: "https://example.com/profile",
      },
    },
    {
      kind: "languages",
      content: [
        ...Array.from({ length: 99 }, (_, index) => ({
          name: `${longLabel}${index}`,
          color: "url(https://example.com/paint.svg)",
          percent: 1,
        })),
        { name: "other", color: null, percent: 1 },
      ],
    },
    {
      kind: "repo-stats",
      content: {
        repositoryCount: largestCount,
        totalStars: largestCount * 100,
        topRepository: {
          name: longLabel,
          url: "https://example.com/repo",
          stars: largestCount,
        },
      },
    },
  ] satisfies ReadonlyArray<Card>;

  for (const card of cards) {
    const svg = render(card);
    expect(svg).toContain("...");
    expect(svg).not.toContain(longLabel);
    expect(svg).not.toContain("example.com");
    expectWithinBudget(card, svg);
    if (card.kind === "languages") {
      expect(svg).toContain("Other 97%</title>");
      expect(svg).toContain('x="32" y="66" width="445"');
    }
  }
});

test("renders distinct empty states and preserves the Monocraft fallback", () => {
  expect(render({ kind: "languages", content: [] })).toContain(
    "<title>Languages. No languages reported</title>",
  );
  expect(
    render({
      kind: "repo-stats",
      content: { repositoryCount: 0, totalStars: 0, topRepository: null },
    }),
  ).toContain(
    "<title>Repo stats. Repositories 0, Total stars 0. No top repository reported</title>",
  );
  const profile = {
    avatarUrl: "https://example.com/avatar",
    url: "https://example.com/profile",
  };
  expect(
    render({ kind: "profile", content: { ...profile, name: "", login: "" } }),
  ).toContain("<title>Profile. No profile name</title>");
  expect(
    render({
      kind: "profile",
      content: { ...profile, name: "Søren 🙂", login: "soren" },
    }),
  ).toContain("<title>Profile. S?ren ?. @soren</title>");
});

function linearChannel(hex: string, start: number) {
  const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return channel <= 4045 / 100_000
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  return (
    0.2126 * linearChannel(hex, 1) +
    0.7152 * linearChannel(hex, 3) +
    0.0722 * linearChannel(hex, 5)
  );
}

test("meets 4.5:1 primary and secondary text contrast on all 16 world fills", () => {
  const fills = new Set<string>();
  for (const monthIndex of [0, 3, 6, 9]) {
    for (const hour of [6, 12, 19, 22]) {
      const state = worldState(new Date(Date.UTC(2026, monthIndex, 12, hour)));
      const { background, text, secondary } = worldPalette(state);
      fills.add(background);
      const backgroundLuminance = luminance(background);
      expect(
        (luminance(text) + 0.05) / (backgroundLuminance + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        (luminance(secondary) + 0.05) / (backgroundLuminance + 0.05),
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
  expect(fills.size).toBe(16);
});
