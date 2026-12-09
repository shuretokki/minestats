import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import type { Module } from "./module";

type RegistryError = {
  readonly kind: "duplicate-module" | "unknown-module";
  readonly name: string;
};

export class ModuleRegistry<TContent = unknown> {
  readonly #modules = new Map<string, Module<TContent>>();

  register(module: Module<TContent>): Result<void, RegistryError> {
    const { name } = module;
    if (this.#modules.has(name)) {
      return err({ kind: "duplicate-module", name });
    }

    this.#modules.set(name, module);
    return ok();
  }

  resolve(name: string): Result<Module<TContent>, RegistryError> {
    const module = this.#modules.get(name);
    return module === undefined
      ? err({ kind: "unknown-module", name })
      : ok(module);
  }
}
