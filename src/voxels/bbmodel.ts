import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";

const MAX_VOXEL_CUBES = 64;
const MAX_VOXEL_COLORS = 8;
const MAX_VOXEL_COORDINATE = 64;
const COLOR_SUFFIX_LENGTH = 6;
const colorSuffix = /_rgb_[a-f0-9]{6}$/iu;

export type VoxelPosition = readonly [number, number, number];

export interface Voxel {
  readonly position: VoxelPosition;
  readonly fill: string;
}

type ElementErrorKind =
  | "non-cube-element"
  | "unsupported-rotation"
  | "invalid-geometry"
  | "invalid-color"
  | "duplicate-cell";

type ElementError = {
  readonly kind: ElementErrorKind;
  readonly index: number;
};

export type BbmodelError =
  | ElementError
  | { readonly kind: "invalid-project" | "unsupported-format" | "nested-group" }
  | {
      readonly kind: "cube-limit" | "color-limit";
      readonly count: number;
      readonly max: number;
    };

const projectSchema = z.object({
  meta: z.object({ format_version: z.string(), model_format: z.string() }),
  elements: z.array(z.unknown()).nonempty(),
  groups: z.array(z.unknown()).optional(),
  outliner: z.array(z.unknown()).optional(),
});

const coordinate = z.int().min(-MAX_VOXEL_COORDINATE).max(MAX_VOXEL_COORDINATE);
const position = z.tuple([coordinate, coordinate, coordinate]);
const vector = z.tuple([z.number(), z.number(), z.number()]);
const cubeType = z.object({ type: z.literal("cube") });
const cubeSchema = z.object({
  from: position,
  to: position,
  name: z.string().optional(),
  rotation: vector.optional(),
  inflate: z.literal(0).optional(),
  stretch: z.tuple([z.literal(1), z.literal(1), z.literal(1)]).optional(),
  rescale: z.literal(false).optional(),
  visibility: z.literal(true).optional(),
  export: z.literal(true).optional(),
});

function parseCube(input: unknown, index: number): Result<Voxel, ElementError> {
  if (!cubeType.safeParse(input).success) {
    return err({ kind: "non-cube-element", index });
  }
  const parsed = cubeSchema.safeParse(input);
  if (!parsed.success) {
    return err({ kind: "invalid-geometry", index });
  }
  const { from, to, name, rotation } = parsed.data;
  if (rotation?.some((angle) => angle !== 0) === true) {
    return err({ kind: "unsupported-rotation", index });
  }
  const [x, y, z] = from;
  const [endX, endY, endZ] = to;
  if (endX !== x + 1 || endY !== y + 1 || endZ !== z + 1) {
    return err({ kind: "invalid-geometry", index });
  }
  if (name === undefined || !colorSuffix.test(name)) {
    return err({ kind: "invalid-color", index });
  }
  return ok({
    position: from,
    fill: name.slice(-COLOR_SUFFIX_LENGTH).toLowerCase(),
  });
}

function parseElements(
  elements: ReadonlyArray<unknown>,
): Result<ReadonlyArray<Voxel>, BbmodelError> {
  if (elements.length > MAX_VOXEL_CUBES) {
    return err({
      kind: "cube-limit",
      count: elements.length,
      max: MAX_VOXEL_CUBES,
    });
  }

  const voxels: Array<Voxel> = [];
  const occupied = new Set<string>();
  const colors = new Set<string>();
  for (const [index, element] of elements.entries()) {
    const cube = parseCube(element, index);
    if (cube.isErr()) {
      return err(cube.error);
    }
    const voxel = cube.value;
    const cell = voxel.position.join(",");
    if (occupied.has(cell)) {
      return err({ kind: "duplicate-cell", index });
    }
    occupied.add(cell);
    colors.add(voxel.fill);
    voxels.push(voxel);
  }
  if (colors.size > MAX_VOXEL_COLORS) {
    return err({
      kind: "color-limit",
      count: colors.size,
      max: MAX_VOXEL_COLORS,
    });
  }
  return ok(voxels);
}

export function parseBbmodel(
  input: unknown,
): Result<ReadonlyArray<Voxel>, BbmodelError> {
  const parsed = projectSchema.safeParse(input);
  if (!parsed.success) {
    return err({ kind: "invalid-project" });
  }
  const { meta, elements, groups = [], outliner = [] } = parsed.data;
  if (meta.format_version !== "5.0" || meta.model_format !== "free") {
    return err({ kind: "unsupported-format" });
  }
  if (
    groups.length > 0 ||
    outliner.some((entry) => typeof entry !== "string")
  ) {
    return err({ kind: "nested-group" });
  }
  return parseElements(elements);
}
