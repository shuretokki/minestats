import { ResultAsync, err, ok } from "neverthrow";
import type { Result } from "neverthrow";
import type { z } from "zod";
import type { SourceUnavailableReason } from "../../core/source";

type GithubTransport = (url: string, init: RequestInit) => Promise<Response>;

export interface GithubOptions {
  readonly login: string;
  readonly token?: string;
  readonly workflowToken?: string;
  readonly transport: GithubTransport;
}

export function request(
  { transport, token, workflowToken }: GithubOptions,
  url: string,
  init: RequestInit,
): ResultAsync<Response, SourceUnavailableReason> {
  return ResultAsync.fromThrowable(
    () => {
      const headers = new Headers(init.headers);
      const credential = token ?? workflowToken;
      if (credential !== undefined) {
        headers.set("Authorization", `Bearer ${credential}`);
      }
      return transport(url, { ...init, headers, redirect: "error" });
    },
    (): SourceUnavailableReason => "network",
  )();
}

export function readJson<T>(
  response: Response,
  schema: z.ZodType<T>,
): ResultAsync<T, SourceUnavailableReason> {
  return ResultAsync.fromThrowable(
    async () => {
      const body: unknown = await response.json();
      return parse(schema, body);
    },
    (): SourceUnavailableReason => "network",
  )().andThen((result) => result);
}

export function parse<T>(
  schema: z.ZodType<T>,
  value: unknown,
): Result<T, SourceUnavailableReason> {
  const parsed = schema.safeParse(value);
  return parsed.success ? ok(parsed.data) : err("network");
}

export function hasRateLimitHeaders({ headers }: Response): boolean {
  return (
    headers.get("x-ratelimit-remaining") === "0" || headers.has("retry-after")
  );
}

export function isSecondaryRateLimitMessage(message: unknown): boolean {
  return (
    typeof message === "string" && /\bsecondary rate limit\b/iu.test(message)
  );
}

export function httpFailure(
  response: Response,
  authenticated: boolean,
): SourceUnavailableReason {
  const { status } = response;
  const rateLimited = hasRateLimitHeaders(response);
  if ((status === 403 || status === 429) && rateLimited) {
    return "rate-limit";
  }
  if ((status === 401 || status === 403) && !authenticated && !rateLimited) {
    return "missing-token";
  }
  return "network";
}
