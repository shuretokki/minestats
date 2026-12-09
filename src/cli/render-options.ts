import { parseArgs } from "node:util";
import { err, fromThrowable, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";

const cardsWithoutLayouts = new Set([
  "calendar",
  "streak",
  "totals",
  "recent-activity",
  "milestones",
]);

const cardKind = z.enum(["profile", "languages", "repo-stats"], {
  error: ({ input }) => {
    if (typeof input === "string" && cardsWithoutLayouts.has(input)) {
      return `${input} has no card layout yet.`;
    }
    return undefined;
  },
});
export const cardKinds = cardKind.options;
export type CardKind = z.infer<typeof cardKind>;

const unique = (kinds: Array<CardKind>) => new Set(kinds).size === kinds.length;
const nonemptyCards = z.array(cardKind).min(1, "Select at least one card.");
const cards = nonemptyCards.refine(unique, "Select each card once.");

const config = z.strictObject({
  githubLogin: z.string().trim().min(1),
  cards,
});
export type RenderConfig = z.infer<typeof config>;

const hasPath = (path: string) => path.trim() !== "";
const pathValue = z.string().refine(hasPath, "Pass a nonblank path.");
const renderDate = z.iso.datetime().transform((date) => new Date(date));
const options = z.object({
  offline: z.boolean(),
  out: pathValue,
  config: pathValue.optional(),
  date: renderDate.optional(),
  card: cards.optional(),
});

type RenderOptions = z.infer<typeof options>;

function validate<T>(schema: z.ZodType<T>, value: unknown): Result<T, string> {
  const parsed = schema.safeParse(value);
  if (parsed.success) {
    return ok(parsed.data);
  }
  return err(parsed.error.issues.map(({ message }) => message).join(" "));
}

const parseFlags = fromThrowable(
  (args: ReadonlyArray<string>) => {
    const parsed = parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: false,
      options: {
        offline: { type: "boolean", default: false },
        out: { type: "string", default: "dist/cards" },
        config: { type: "string" },
        date: { type: "string" },
        card: { type: "string", multiple: true },
        help: { type: "boolean", short: "h" },
      },
    });
    return parsed.values;
  },
  () => "Invalid arguments. Use --help to see the available flags.",
);

export function parseRenderOptions(
  args: ReadonlyArray<string>,
): Result<RenderOptions | "help", string> {
  const parsed = parseFlags(args);
  return parsed.andThen((values) => {
    if (values.help === true) {
      return ok<"help">("help");
    }
    return validate(options, values);
  });
}

export function parseRenderConfig(value: unknown) {
  return validate(config, value);
}

export function selectCards(
  configured: ReadonlyArray<CardKind>,
  requested: ReadonlyArray<CardKind> | undefined,
): Result<ReadonlyArray<CardKind>, string> {
  if (requested === undefined) {
    return ok(configured);
  }

  const missing = requested.find((kind) => !configured.includes(kind));
  if (missing !== undefined) {
    return err(`${missing} is absent from the configured card list.`);
  }
  return ok(configured.filter((kind) => requested.includes(kind)));
}
