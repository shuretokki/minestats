import { err, errAsync, ok } from "neverthrow";
import type { Result, ResultAsync } from "neverthrow";
import { z } from "zod";
import type { SourceUnavailableReason } from "../../core/source";
import {
  hasRateLimitHeaders,
  httpFailure,
  isSecondaryRateLimitMessage,
  parse,
  readJson,
  request,
} from "./request";
import type { GithubOptions } from "./request";

const profileQuery = `
  user(login: $login) {
    login
    name
    avatarUrl
    url
    repositories(first: 100, ownerAffiliations: [OWNER], privacy: PUBLIC,
                 orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        name
        url
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
  }
`;

const calendarQuery = `
  calendarUser: user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount color } }
      }
    }
  }
`;

const count = z.int().nonnegative();
const url = z.url({ protocol: /^https$/ });

export const profile = z.object({
  login: z.string(),
  name: z.string().nullable(),
  avatarUrl: url,
  url,
});

const languageEdge = z.object({
  size: count,
  node: z.object({ name: z.string(), color: z.string().nullable() }),
});

const repository = z.object({
  name: z.string(),
  url,
  stargazerCount: count,
  languages: z
    .object({ edges: z.array(languageEdge.nullable()).nullable() })
    .nullable(),
});

export const repositories = z.object({
  repositories: z.object({
    totalCount: count,
    nodes: z.array(repository.nullable()).nullable(),
  }),
});

export const calendar = z.object({
  contributionsCollection: z.object({
    contributionCalendar: z.object({
      totalContributions: count,
      weeks: z.array(
        z.object({
          contributionDays: z.array(
            z.object({
              date: z.iso.date(),
              contributionCount: count,
              color: z.string(),
            }),
          ),
        }),
      ),
    }),
  }),
});

const graphqlError = z.object({
  message: z.string(),
  type: z.string().optional(),
  extensions: z.object({ type: z.string().optional() }).optional(),
  path: z.array(z.union([z.string(), z.int()])).optional(),
});

const envelope = z.object({
  data: z
    .object({ user: z.unknown(), calendarUser: z.unknown().optional() })
    .nullish(),
  errors: z.array(graphqlError).optional(),
  message: z.unknown().optional(),
});

type GraphqlResponse = z.infer<typeof envelope>;
type GraphqlError = z.infer<typeof graphqlError>;

function errorType(error: GraphqlError): string | undefined {
  return error.type ?? error.extensions?.type;
}

function isRateLimited(error: GraphqlError): boolean {
  return errorType(error) === "RATE_LIMITED";
}

function isSecondaryRateLimited({ message, errors }: GraphqlResponse): boolean {
  return (
    isSecondaryRateLimitMessage(message) ||
    errors?.some((error) => isSecondaryRateLimitMessage(error.message)) === true
  );
}

function graphqlFailure(
  response: Response,
): ResultAsync<never, SourceUnavailableReason> {
  const reason = httpFailure(response, true);
  if (
    (response.status !== 403 && response.status !== 429) ||
    reason === "rate-limit"
  ) {
    return errAsync(reason);
  }

  return readJson(response, envelope)
    .map((body): SourceUnavailableReason =>
      body.errors?.some(isRateLimited) === true ||
      (response.status === 403 && isSecondaryRateLimited(body))
        ? "rate-limit"
        : reason,
    )
    .orElse(() => ok(reason))
    .andThen((failure) => err(failure));
}

function validateErrors(
  body: GraphqlResponse,
  response: Response,
): Result<GraphqlResponse, SourceUnavailableReason> {
  const errors = body.errors ?? [];
  if (
    errors.some(isRateLimited) ||
    (response.status === 200 && isSecondaryRateLimited(body)) ||
    (errors.length > 0 && hasRateLimitHeaders(response))
  ) {
    return err("rate-limit");
  }
  if (
    errors.some((error) => error.path === undefined || error.path.length === 0)
  ) {
    return err("network");
  }
  return ok(body);
}

export function loadGraphql(
  options: GithubOptions,
): ResultAsync<GraphqlResponse, SourceUnavailableReason> {
  const { login, token, workflowToken } = options;
  if (token === undefined && workflowToken === undefined) {
    return errAsync("missing-token");
  }

  const query = `query Minestats($login: String!) {
    ${profileQuery}
    ${token === undefined ? "" : calendarQuery}
  }`;

  return request(options, "https://api.github.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login } }),
  }).andThen((response) => {
    if (!response.ok) {
      return graphqlFailure(response);
    }

    return readJson(response, envelope).andThen((body) =>
      validateErrors(body, response),
    );
  });
}

export function select<T>(
  body: GraphqlResponse,
  field: "profile" | "repositories" | "calendar",
  schema: z.ZodType<T>,
): Result<T, SourceUnavailableReason> {
  const root = field === "calendar" ? "calendarUser" : "user";
  const failed = body.errors?.some(({ path }) => {
    if (path?.[0] !== root) {
      return false;
    }
    if (field === "calendar" || path.length === 1) {
      return true;
    }
    return (path[1] === "repositories") === (field === "repositories");
  });
  return failed === true ? err("network") : parse(schema, body.data?.[root]);
}
