import { expect, test } from "bun:test";
import { errAsync } from "neverthrow";
import { previewSources } from "../../../src/cli/preview-fixtures";
import { renderCards } from "../../../src/cli/render-cards";
import { sourceUnavailableReason } from "../../../src/core/source";

const date = new Date("2026-07-12T12:00:00Z");

const reasons = sourceUnavailableReason.options;

test.each(reasons)("reports %s by card", async (reason) => {
  const sources = {
    ...previewSources,
    repositories: { load: () => errAsync(reason) },
  };
  const result = await renderCards([{ kind: "repo-stats", date }], sources);
  expect(result._unsafeUnwrapErr()).toBe(`repo-stats: ${reason}`);
});
