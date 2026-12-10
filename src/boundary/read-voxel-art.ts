import { open } from "node:fs/promises";
import { err, fromThrowable, ResultAsync } from "neverthrow";
import type { Result } from "neverthrow";
import { parseBbmodel } from "../voxels/bbmodel";
import type { BbmodelError } from "../voxels/bbmodel";
import { projectVoxels } from "../voxels/isometric";
import type { VoxelArt } from "../voxels/isometric";

const MAX_BBMODEL_BYTES = 128 * 1024;

type VoxelArtError =
  | BbmodelError
  | { readonly kind: "unreadable-file" | "invalid-json" }
  | { readonly kind: "file-size-limit"; readonly maxBytes: number };

async function readBounded(path: string) {
  const file = await open(path, "r");
  try {
    const buffer = new Uint8Array(MAX_BBMODEL_BYTES + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(
        buffer,
        offset,
        buffer.length - offset,
      );
      if (bytesRead === 0) {
        break;
      }
      offset += bytesRead;
    }
    return buffer.subarray(0, offset);
  } finally {
    await file.close();
  }
}

const parseDocument = fromThrowable(
  (bytes: Uint8Array) => {
    const value: unknown = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    return parseBbmodel(value);
  },
  (): VoxelArtError => ({ kind: "invalid-json" }),
);

function importBytes(bytes: Uint8Array): Result<VoxelArt, VoxelArtError> {
  if (bytes.length > MAX_BBMODEL_BYTES) {
    return err({ kind: "file-size-limit", maxBytes: MAX_BBMODEL_BYTES });
  }
  return parseDocument(bytes)
    .andThen((voxels) => voxels)
    .map(projectVoxels);
}

export function readVoxelArt(
  path: string,
): ResultAsync<VoxelArt, VoxelArtError> {
  return ResultAsync.fromThrowable(readBounded, (): VoxelArtError => ({
    kind: "unreadable-file",
  }))(path).andThen(importBytes);
}
