import { expect, test } from "bun:test";
import { err, ok, okAsync } from "neverthrow";
import { createModule } from "../../../src/core/module";
import { ModuleRegistry } from "../../../src/core/module-registry";

test("registers and resolves modules with different source data types", async () => {
  const registry = new ModuleRegistry<string>();
  const stats = createModule(
    "stats",
    { load: () => okAsync(3) },
    (count) => `${count} stats`,
  );
  const profile = createModule(
    "profile",
    { load: () => okAsync("Alex") },
    (name) => name,
  );

  expect(registry.register(stats)).toEqual(ok());
  expect(registry.register(profile)).toEqual(ok());
  expect(registry.resolve("stats")).toEqual(ok(stats));
  expect(registry.resolve("profile")).toEqual(ok(profile));
  expect(await stats.render()).toEqual({ kind: "content", content: "3 stats" });
});

test("rejects duplicate registration and keeps the original module", () => {
  const registry = new ModuleRegistry<string>();
  const original = createModule("stats", undefined, () => "original");
  const duplicate = createModule("stats", undefined, () => "duplicate");

  expect(registry.register(original)).toEqual(ok());
  expect(registry.register(duplicate)).toEqual(
    err({ kind: "duplicate-module", name: "stats" }),
  );
  expect(registry.resolve("stats")).toEqual(ok(original));
});

test("returns an error for an unknown name", () => {
  const registry = new ModuleRegistry();

  expect(registry.resolve("stats")).toEqual(
    err({ kind: "unknown-module", name: "stats" }),
  );
});
