import { expect, mock, test } from "bun:test";
import { errAsync } from "neverthrow";
import { createModule } from "../../../src/core/module";
import { sourceUnavailableReason } from "../../../src/core/source";

test.each(sourceUnavailableReason.options)(
  "renders a placeholder for %s",
  async (reason) => {
    const renderContent = mock(() => "card");
    const module = createModule(
      "stats",
      { load: () => errAsync(reason) },
      renderContent,
    );

    expect(await module.render()).toEqual({ kind: "placeholder", reason });
    expect(renderContent).not.toHaveBeenCalled();
  },
);

test("renders a placeholder when no source is configured", async () => {
  const renderContent = mock(() => "card");
  const module = createModule("stats", undefined, renderContent);

  expect(await module.render()).toEqual({
    kind: "placeholder",
    reason: "missing-source",
  });
  expect(renderContent).not.toHaveBeenCalled();
});
