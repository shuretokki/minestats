import { afterEach, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readVoxelArt } from "../../../src/boundary/read-voxel-art";
import { voxelDecoration } from "../../../src/cards/layout";
import { buildSvg, svgElement } from "../../../src/svg/builder";
import type { VoxelArt } from "../../../src/voxels/isometric";

const directories: Array<string> = [];
const maxInputBytes = 128 * 1024;
const meta = { format_version: "5.0", model_format: "free" };

afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((path) => rm(path, { recursive: true })),
  );
});

function fixture(name: string) {
  return fileURLToPath(
    new URL(`../../fixtures/voxels/${name}.bbmodel`, import.meta.url),
  );
}

function cube(x: number, rgb = "669955") {
  return {
    type: "cube",
    name: `piece_rgb_${rgb}`,
    from: [x, 0, 0],
    to: [x + 1, 1, 1],
  };
}

async function writeInput(input: string | Uint8Array) {
  const directory = await mkdtemp(join(tmpdir(), "minestats-voxels-"));
  directories.push(directory);
  const path = join(directory, "input.bbmodel");
  await writeFile(path, input);
  return path;
}

async function readProject(input: unknown) {
  return readVoxelArt(await writeInput(JSON.stringify(input)));
}

function triangles(art: VoxelArt) {
  return art.paths.flatMap(({ d, fill }) =>
    [...d.matchAll(/M[^Z]+Z/gu)].map(([path]) => ({ path, fill })),
  );
}

test("projects one cube into three shaded rhombi on the integer grid", async () => {
  const art = (await readVoxelArt(fixture("single")))._unsafeUnwrap();
  expect([art.width, art.height]).toEqual([2, 4]);
  expect(art.paths.map(({ fill }) => fill)).toEqual([
    "#507742",
    "#669955",
    "#78a569",
  ]);
  expect(triangles(art).filter(({ fill }) => fill === "#78a569")).toEqual([
    { path: "M1 0L1 2L0 1Z", fill: "#78a569" },
    { path: "M1 0L2 1L1 2Z", fill: "#78a569" },
  ]);
  expect(triangles(art)).toHaveLength(6);
});

test("drops the shared face in a vertical stack", async () => {
  const art = (await readVoxelArt(fixture("stack")))._unsafeUnwrap();
  expect(art.paths).toHaveLength(3);
  expect(triangles(art)).toHaveLength(10);
  expect(triangles(art).filter(({ fill }) => fill === "#78a569")).toHaveLength(
    2,
  );
});

test("keeps all front triangles and clips the back cube before grouping by color", async () => {
  const art = (await readVoxelArt(fixture("two-colors")))._unsafeUnwrap();
  const visible = triangles(art);
  const frontFills = new Set(["#774250", "#995566", "#a56978"]);
  expect(visible).toHaveLength(10);
  expect(visible.filter(({ fill }) => frontFills.has(fill))).toHaveLength(6);
});

test("accepts 64 cubes and rejects a 65th with the count and limit", async () => {
  const elements = Array.from({ length: 65 }, (_, index) => cube(index - 32));
  const withinLimit = await readProject({
    meta,
    elements: elements.slice(0, 64),
  });
  expect(withinLimit.isOk()).toBe(true);
  const overLimit = await readProject({ meta, elements });
  expect(overLimit._unsafeUnwrapErr()).toEqual({
    kind: "cube-limit",
    count: 65,
    max: 64,
  });
});

test("accepts eight colors and rejects a ninth with the count and limit", async () => {
  const elements = Array.from({ length: 8 }, (_, index) =>
    cube(index, `66995${index}`),
  );
  expect((await readProject({ meta, elements })).isOk()).toBe(true);
  const result = await readVoxelArt(fixture("too-many-colors"));
  expect(result._unsafeUnwrapErr()).toEqual({
    kind: "color-limit",
    count: 9,
    max: 8,
  });
});

test("reports distinct errors for element type, rotation, nesting, and duplicate cells", async () => {
  const cases: Array<[object, object]> = [
    [{ elements: [{ type: "mesh" }] }, { kind: "non-cube-element", index: 0 }],
    [
      { elements: [{ ...cube(0), rotation: [0, 90, 0] }] },
      { kind: "unsupported-rotation", index: 0 },
    ],
    [{ groups: [{ uuid: "group" }] }, { kind: "nested-group" }],
    [{ outliner: [{ uuid: "group", children: [] }] }, { kind: "nested-group" }],
    [{ elements: [cube(0), cube(0)] }, { kind: "duplicate-cell", index: 1 }],
  ];
  for (const [overrides, expected] of cases) {
    const result = await readProject({
      meta,
      elements: [cube(0)],
      ...overrides,
    });
    expect<object>(result._unsafeUnwrapErr()).toEqual(expected);
  }
});

test("reports invalid geometry and invalid color", async () => {
  const cases: Array<[object, string]> = [
    [{ ...cube(0), to: [2, 1, 1] }, "invalid-geometry"],
    [cube(64), "invalid-geometry"],
    [{ ...cube(0), inflate: 1 }, "invalid-geometry"],
    [{ ...cube(0), stretch: [2, 1, 1] }, "invalid-geometry"],
    [{ ...cube(0), name: "missing-color" }, "invalid-color"],
    [{ ...cube(0), name: "piece_rgb_66995Z" }, "invalid-color"],
  ];
  for (const [element, kind] of cases) {
    const result = await readProject({ meta, elements: [element] });
    expect<object>(result._unsafeUnwrapErr()).toEqual({ kind, index: 0 });
  }
});

test("rejects malformed input and unsupported project formats", async () => {
  const malformed = await readVoxelArt(await writeInput("{"));
  expect(malformed._unsafeUnwrapErr()).toEqual({ kind: "invalid-json" });
  const invalidUtf8 = await readVoxelArt(await writeInput(Uint8Array.of(0xff)));
  expect(invalidUtf8._unsafeUnwrapErr()).toEqual({ kind: "invalid-json" });
  const empty = await readProject({ meta, elements: [] });
  expect(empty._unsafeUnwrapErr()).toEqual({ kind: "invalid-project" });
  const legacy = await readProject({
    meta: { ...meta, format_version: "4.10" },
    elements: [cube(0)],
  });
  expect(legacy._unsafeUnwrapErr()).toEqual({ kind: "unsupported-format" });
});

test("bounds the file read and reports unreadable input", async () => {
  const json = JSON.stringify({ meta, elements: [cube(0)] });
  const exactSize = json.padEnd(maxInputBytes);
  expect((await readVoxelArt(await writeInput(exactSize))).isOk()).toBe(true);
  const oversized = await readVoxelArt(await writeInput(`${exactSize} `));
  expect(oversized._unsafeUnwrapErr()).toEqual({
    kind: "file-size-limit",
    maxBytes: maxInputBytes,
  });
  const missing = await readVoxelArt(fixture("absent"));
  expect(missing._unsafeUnwrapErr()).toEqual({ kind: "unreadable-file" });
});

test("discards texture data, external references, and naming variations", async () => {
  const plain = await readProject({ meta, elements: [cube(0)] });
  const painted = await readProject({
    meta,
    elements: [
      {
        ...cube(0),
        name: "https://example.com/paint_rgb_669955",
        origin: [5, 5, 5],
        rotation: [0, 0, 0],
        faces: { up: { texture: 0, uv: [0, 0, 1, 1] } },
      },
    ],
    textures: [
      {
        source: "data:image/png;base64,fixture",
        path: "https://example.com/paint.png",
      },
    ],
  });
  const art = painted._unsafeUnwrap();
  expect(art).toEqual(plain._unsafeUnwrap());
  expect(artSvg(art)).not.toMatch(/<image\b|\bhref=|example\.com|data:/u);
});

function artSvg(art: VoxelArt) {
  const children = art.paths.map((attributes) =>
    svgElement("path", attributes),
  );
  return buildSvg({}, children)._unsafeUnwrap();
}

test("serializes the same bytes after input reordering", async () => {
  const rear = cube(0);
  const front = { ...cube(1, "995566"), from: [1, 1, 0], to: [2, 2, 1] };
  const reversed = await readProject({ meta, elements: [front, rear] });
  const forward = (await readVoxelArt(fixture("two-colors")))._unsafeUnwrap();
  const encoder = new TextEncoder();
  expect(encoder.encode(artSvg(reversed._unsafeUnwrap()))).toEqual(
    encoder.encode(artSvg(forward)),
  );
});

test("fits the decoration budget with 384 visible triangles and 24 fills", async () => {
  const colors = [
    "914542",
    "498a56",
    "4577aa",
    "bb8b31",
    "704b92",
    "3c828c",
    "907150",
    "b85c82",
  ];
  const rows = Array.from({ length: 8 }, (_, row) =>
    colors.map((rgb, column) => {
      const x = 4 * column - 14;
      const z = 4 * row - 14;
      return { ...cube(x, rgb), from: [x, 0, z], to: [x + 1, 1, z + 1] };
    }),
  );
  const result = await readProject({ meta, elements: rows.flat() });
  const art = result._unsafeUnwrap();
  const node = voxelDecoration(art, { x: 332, y: 66, sizePx: 64 });
  const svg = buildSvg({}, [node])._unsafeUnwrap();
  expect(triangles(art)).toHaveLength(384);
  expect(node.children).toHaveLength(24);
  expect(new TextEncoder().encode(svg).byteLength).toBeLessThanOrEqual(
    12 * 1024,
  );
});
