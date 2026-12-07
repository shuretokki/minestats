import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";

const label = z.string().trim().min(1);

export function parseLabel(input: unknown): Result<string, z.ZodError> {
  const parsed = label.safeParse(input);
  return parsed.success ? ok(parsed.data) : err(parsed.error);
}
