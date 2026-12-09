import { expect, test } from "bun:test";
import fc from "fast-check";
import { ok } from "neverthrow";
import { parseLabel } from "../../src/index";

test("trims nonempty labels", () => {
  fc.assert(
    fc.property(
      fc.string().filter((text) => text.trim().length > 0),
      (text) => {
        expect(parseLabel(` ${text} `)).toEqual(ok(text.trim()));
      },
    ),
  );
});

test("rejects blank and non-string labels", () => {
  expect(parseLabel("  ").isErr()).toBe(true);
  expect(parseLabel(42).isErr()).toBe(true);
});
