import type { Voxel, VoxelPosition } from "./bbmodel";

type Point = readonly [number, number];
type Triangle = readonly [Point, Point, Point];

interface Face {
  readonly axis: 0 | 1 | 2;
  readonly normal: VoxelPosition;
  readonly edges: readonly [VoxelPosition, VoxelPosition];
  readonly tone: number;
}

interface VisibleTriangle {
  readonly points: Triangle;
  readonly depth: number;
  readonly fill: string;
}

interface VoxelPath {
  readonly d: string;
  readonly fill: string;
}

export interface VoxelArt {
  readonly width: number;
  readonly height: number;
  readonly paths: ReadonlyArray<VoxelPath>;
}

const xAxis: VoxelPosition = [1, 0, 0];
const yAxis: VoxelPosition = [0, 1, 0];
const zAxis: VoxelPosition = [0, 0, 1];
const topWhiteMix = 0.12;
const rightBlackMix = 0.22;
const faces: ReadonlyArray<Face> = [
  { axis: 0, normal: xAxis, edges: [zAxis, yAxis], tone: -rightBlackMix },
  { axis: 1, normal: yAxis, edges: [xAxis, zAxis], tone: topWhiteMix },
  { axis: 2, normal: zAxis, edges: [yAxis, xAxis], tone: 0 },
];

function add(a: VoxelPosition, b: VoxelPosition): VoxelPosition {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function lattice([x, y, z]: VoxelPosition): Point {
  return [x - y, z - y];
}

function screen([u, v]: Point): Point {
  return [u - v, u + v];
}

function shade(rgb: string, tone: number): string {
  const channels = [rgb.slice(0, 2), rgb.slice(2, 4), rgb.slice(4, 6)];
  const target = tone > 0 ? 255 : 0;
  const mix = Math.abs(tone);
  const shaded = channels.map((hex) => {
    const channel = Number.parseInt(hex, 16);
    return Math.round(channel + (target - channel) * mix)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${shaded.join("")}`;
}

function faceTriangles(
  corner: VoxelPosition,
  face: Face,
): ReadonlyArray<Triangle> {
  const [first, second] = face.edges;
  const a = lattice(corner);
  const b = lattice(add(corner, first));
  const c = lattice(add(add(corner, first), second));
  const d = lattice(add(corner, second));
  return [
    [a, b, c],
    [a, c, d],
  ];
}

function triangleDepth(
  points: Triangle,
  corner: VoxelPosition,
  axis: Face["axis"],
) {
  const planeDepth = points.length * corner[axis];
  if (axis === 1) {
    return planeDepth;
  }
  const projectedAxis = axis === 0 ? 0 : 1;
  return points.reduce(
    (depth, point) => depth - point[projectedAxis],
    planeDepth,
  );
}

function recordVisibleFace(
  visible: Map<string, VisibleTriangle>,
  corner: VoxelPosition,
  face: Face & { readonly fill: string },
) {
  for (const points of faceTriangles(corner, face)) {
    const key = points
      .map((point) => point.join(","))
      .sort()
      .join("/");
    const depth = triangleDepth(points, corner, face.axis);
    const previous = visible.get(key);
    if (previous === undefined || depth > previous.depth) {
      visible.set(key, { points, depth, fill: face.fill });
    }
  }
}

function collectVisible(voxels: ReadonlyArray<Voxel>) {
  const occupied = new Set(voxels.map(({ position }) => position.join(",")));
  const visible = new Map<string, VisibleTriangle>();
  for (const voxel of voxels) {
    for (const face of faces) {
      const corner = add(voxel.position, face.normal);
      if (occupied.has(corner.join(","))) {
        continue;
      }
      recordVisibleFace(visible, corner, {
        ...face,
        fill: shade(voxel.fill, face.tone),
      });
    }
  }
  return [...visible.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, triangle]) => triangle);
}

function trianglePath(points: Triangle, minX: number, minY: number): string {
  return `M${points.map(([x, y]) => `${x - minX} ${y - minY}`).join("L")}Z`;
}

export function projectVoxels(voxels: ReadonlyArray<Voxel>): VoxelArt {
  const triangles = collectVisible(voxels).map(
    ({ points: [a, b, c], fill }) => ({
      points: [screen(a), screen(b), screen(c)] satisfies Triangle,
      fill,
    }),
  );
  const points = triangles.flatMap((triangle) => triangle.points);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const paths = new Map<string, string>();
  for (const { fill, points: triangle } of triangles) {
    const d = trianglePath(triangle, minX, minY);
    paths.set(fill, `${paths.get(fill) ?? ""}${d}`);
  }
  return {
    width: Math.max(...xs) - minX,
    height: Math.max(...ys) - minY,
    paths: [...paths.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([fill, d]) => ({ d, fill })),
  };
}
