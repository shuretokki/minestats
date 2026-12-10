import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readVoxelArt } from "../../../src/boundary/read-voxel-art";
import { voxelDecoration } from "../../../src/cards/layout";
import { buildSvg } from "../../../src/svg/builder";

const artDirectory = fileURLToPath(
  new URL("../../../assets/blockbench/voxels/", import.meta.url),
);
const maxDecorationBytes = 12 * 1024;

test("every shipped voxel model imports and fits a card decoration", async () => {
  const names = (await readdir(artDirectory)).filter((name) =>
    name.endsWith(".bbmodel"),
  );
  expect(names).toEqual(["diamond-pickaxe.bbmodel", "oak-sapling.bbmodel"]);
  for (const name of names) {
    const art = (await readVoxelArt(`${artDirectory}${name}`))._unsafeUnwrap();
    const node = voxelDecoration(art, { x: 332, y: 66, sizePx: 64 });
    const svg = buildSvg({}, [node])._unsafeUnwrap();
    expect(art.paths.length).toBeGreaterThan(0);
    expect(new TextEncoder().encode(svg).byteLength).toBeLessThanOrEqual(
      maxDecorationBytes,
    );
  }
});
