import type { Source, SourceUnavailableReason } from "./source";

type ModuleOutput<TContent> =
  | { readonly kind: "content"; readonly content: TContent }
  | {
      readonly kind: "placeholder";
      readonly reason: SourceUnavailableReason | "missing-source";
    };

export interface Module<TContent> {
  readonly name: string;
  readonly render: () => Promise<ModuleOutput<TContent>>;
}

export function createModule<TData, TContent>(
  name: string,
  source: Source<TData> | undefined,
  renderContent: (data: TData) => TContent,
): Module<TContent> {
  return {
    name,
    async render() {
      if (source === undefined) {
        return { kind: "placeholder", reason: "missing-source" };
      }

      return source.load().match<ModuleOutput<TContent>>(
        (data) => ({ kind: "content", content: renderContent(data) }),
        (reason) => ({ kind: "placeholder", reason }),
      );
    },
  };
}
