import { err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import { z } from "zod";
import { runRenderCommand } from "./boundary/render-command";

const label = z.string().trim().min(1);

export function parseLabel(input: unknown): Result<string, z.ZodError> {
  const parsed = label.safeParse(input);
  return parsed.success ? ok(parsed.data) : err(parsed.error);
}

if (import.meta.main) {
  await runRenderCommand(process.argv.slice(2), {
    cwd: process.cwd(),
    env: process.env,
  }).match(
    (message) => {
      if (message !== undefined) {
        process.stdout.write(message);
      }
    },
    ({ exitCode, message }) => {
      process.stderr.write(`${message}\n`);
      process.exitCode = exitCode;
    },
  );
}
