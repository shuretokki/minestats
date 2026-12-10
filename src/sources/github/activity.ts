import { err, errAsync, fromThrowable, ok } from "neverthrow";
import type { ResultAsync } from "neverthrow";
import { z } from "zod";
import type { SourceUnavailableReason } from "../../core/source";
import {
  httpFailure,
  isSecondaryRateLimitMessage,
  readJson,
  request,
} from "./request";
import type { GithubOptions } from "./request";

const activity = z.array(
  z.object({
    id: z.string(),
    type: z.string().nullable(),
    repo: z.object({ name: z.string() }),
    created_at: z.iso.datetime({ offset: true }).nullable(),
  }),
);

const errorBody = z.object({ message: z.string() });

export type GithubActivity = z.infer<typeof activity>;

const encodeLogin = fromThrowable(
  encodeURIComponent,
  (): SourceUnavailableReason => "network",
);

export function loadActivity(
  options: GithubOptions,
): ResultAsync<GithubActivity, SourceUnavailableReason> {
  const { login, token, workflowToken } = options;
  const authenticated = token !== undefined || workflowToken !== undefined;
  return encodeLogin(login)
    .asyncAndThen((username) =>
      request(
        options,
        `https://api.github.com/users/${username}/events/public`,
        {
          method: "GET",
          headers: {
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2026-03-10",
          },
        },
      ),
    )
    .andThen((response) => {
      if (response.ok) {
        return readJson(response, activity);
      }

      const reason = httpFailure(response, authenticated);
      if (
        (response.status !== 403 && response.status !== 429) ||
        reason === "rate-limit"
      ) {
        return errAsync(reason);
      }

      return readJson(response, errorBody)
        .map(({ message }): SourceUnavailableReason =>
          isSecondaryRateLimitMessage(message) ? "rate-limit" : reason,
        )
        .orElse(() => ok(reason))
        .andThen((failure) => err(failure));
    });
}
