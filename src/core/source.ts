import type { ResultAsync } from "neverthrow";
import { z } from "zod";

export const sourceUnavailableReason = z.enum([
  "missing-token",
  "network",
  "rate-limit",
]);

export type SourceUnavailableReason = z.infer<typeof sourceUnavailableReason>;

export interface Source<TData> {
  readonly load: () => ResultAsync<TData, SourceUnavailableReason>;
}
