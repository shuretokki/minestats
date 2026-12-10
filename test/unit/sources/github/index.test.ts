import { expect, mock, test } from "bun:test";
import { err, ok } from "neverthrow";
import { createGithubSources } from "../../../../src/sources/github";
import calendarForbidden from "../../../fixtures/github/graphql-calendar-forbidden.json";
import graphqlRateLimit from "../../../fixtures/github/graphql-rate-limit.json";
import graphqlSecondaryRateLimit from "../../../fixtures/github/graphql-secondary-rate-limit.json";
import graphqlSuccess from "../../../fixtures/github/graphql-success.json";
import withoutCalendar from "../../../fixtures/github/graphql-without-calendar.json";
import restActivityOffsets from "../../../fixtures/github/rest-activity-offsets.json";
import restActivity from "../../../fixtures/github/rest-activity.json";
import restForbidden from "../../../fixtures/github/rest-forbidden.json";
import restMalformed from "../../../fixtures/github/rest-malformed.json";
import restSecondaryRateLimit from "../../../fixtures/github/rest-secondary-rate-limit.json";
import restUnavailable from "../../../fixtures/github/rest-unavailable.json";

const login = "octocat-test";
const token = "fixture-pat";
const graphqlUrl = "https://api.github.com/graphql";
const activityUrl = `https://api.github.com/users/${login}/events/public`;

function replay(graphql: Response, activity = Response.json(restActivity)) {
  return mock((url: string, init: RequestInit): Promise<Response> => {
    if (url === graphqlUrl && init.method === "POST") {
      return Promise.resolve(graphql.clone());
    }
    if (url === activityUrl && init.method === "GET") {
      return Promise.resolve(activity.clone());
    }
    return Promise.reject(new Error("Unexpected request"));
  });
}

test("loads all sources with one request per endpoint", async () => {
  const fetch = replay(Response.json(graphqlSuccess));
  const sources = createGithubSources({
    login,
    token,
    transport: fetch,
  });
  expect(fetch).not.toHaveBeenCalled();

  const [profile, repositories, calendar, activity] = await Promise.all([
    sources.profile.load(),
    sources.repositories.load(),
    sources.calendar.load(),
    sources.activity.load(),
  ]);
  expect(profile).toEqual(
    ok({
      login,
      name: null,
      avatarUrl: "https://example.com/octocat-test.png",
      url: "https://github.com/octocat-test",
    }),
  );
  expect(repositories).toEqual(ok(graphqlSuccess.data.user.repositories));
  const { contributionsCollection } = graphqlSuccess.data.calendarUser;
  expect(calendar).toEqual(ok(contributionsCollection.contributionCalendar));
  expect(activity).toEqual(ok(restActivity));
  expect(await sources.profile.load()).toEqual(profile);
  expect(await sources.activity.load()).toEqual(activity);

  const urls = fetch.mock.calls.map(([url]) => url);
  expect(urls).toEqual([graphqlUrl, activityUrl]);
  const graphql = fetch.mock.calls[0]?.[1];
  expect(new Headers(graphql?.headers).get("authorization")).toBe(
    "Bearer fixture-pat",
  );
  expect(graphql?.body).toContain("contributionsCollection");
  expect(graphql?.body).toContain('"variables":{"login":"octocat-test"}');
});

test("loads public data with only the workflow token", async () => {
  const fetch = replay(Response.json(withoutCalendar));
  const sources = createGithubSources({
    login,
    workflowToken: "fixture-workflow",
    transport: fetch,
  });

  expect(await sources.calendar.load()).toEqual(err("missing-token"));
  expect(fetch).not.toHaveBeenCalled();

  const { repositories, ...profile } = withoutCalendar.data.user;
  expect(await sources.profile.load()).toEqual(ok(profile));
  expect(await sources.repositories.load()).toEqual(ok(repositories));
  expect(await sources.activity.load()).toEqual(ok(restActivity));
  const urls = fetch.mock.calls.map(([url]) => url);
  expect(urls).toEqual([graphqlUrl, activityUrl]);
  const graphql = fetch.mock.calls[0]?.[1];
  expect(new Headers(graphql?.headers).get("authorization")).toBe(
    "Bearer fixture-workflow",
  );
  expect(typeof graphql?.body).toBe("string");
  expect(graphql?.body).not.toContain("contributionsCollection");
});

test("keeps public GraphQL data when the calendar field fails", async () => {
  const fetch = replay(Response.json(calendarForbidden));
  const sources = createGithubSources({
    login,
    token,
    transport: fetch,
  });

  const { repositories, ...profile } = calendarForbidden.data.user;
  expect(await sources.calendar.load()).toEqual(err("network"));
  expect(await sources.profile.load()).toEqual(ok(profile));
  expect(await sources.repositories.load()).toEqual(ok(repositories));
  expect(fetch).toHaveBeenCalledTimes(1);
});

test.each([200, 403, 429])(
  "maps GraphQL RATE_LIMITED on HTTP %i",
  async (status) => {
    const fetch = replay(Response.json(graphqlRateLimit, { status }));
    const sources = createGithubSources({ login, token, transport: fetch });

    expect(await sources.profile.load()).toEqual(err("rate-limit"));
    expect(await sources.repositories.load()).toEqual(err("rate-limit"));
    expect(await sources.activity.load()).toEqual(ok(restActivity));
    expect(fetch).toHaveBeenCalledTimes(2);
  },
);

test.each([200, 403])(
  "maps a GraphQL secondary limit without rate-limit headers on HTTP %i",
  async (status) => {
    const fetch = replay(Response.json(graphqlSecondaryRateLimit, { status }));
    const sources = createGithubSources({ login, token, transport: fetch });

    expect(await sources.profile.load()).toEqual(err("rate-limit"));
    expect(await sources.repositories.load()).toEqual(err("rate-limit"));
    expect(await sources.calendar.load()).toEqual(err("rate-limit"));
    expect(fetch).toHaveBeenCalledTimes(1);
  },
);

test("maps a top-level secondary limit message on the GraphQL endpoint", async () => {
  const fetch = replay(Response.json(restSecondaryRateLimit, { status: 403 }));
  const sources = createGithubSources({ login, token, transport: fetch });

  expect(await sources.profile.load()).toEqual(err("rate-limit"));
});

test("loads only public REST activity without credentials", async () => {
  const fetch = replay(Response.json(withoutCalendar));
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.profile.load()).toEqual(err("missing-token"));
  expect(await sources.repositories.load()).toEqual(err("missing-token"));
  expect(await sources.calendar.load()).toEqual(err("missing-token"));
  expect(fetch).not.toHaveBeenCalled();

  expect(await sources.activity.load()).toEqual(ok(restActivity));
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([activityUrl]);
  const activityHeaders = new Headers(fetch.mock.calls[0]?.[1].headers);
  expect(activityHeaders.has("authorization")).toBe(false);
});

test("keeps the existing mapping for plain forbidden responses", async () => {
  const response = Response.json(restForbidden, { status: 403 });
  const fetch = replay(response, response);
  const anonymous = createGithubSources({ login, transport: fetch });
  const authenticated = createGithubSources({ login, token, transport: fetch });

  expect(await anonymous.activity.load()).toEqual(err("missing-token"));
  expect(await authenticated.activity.load()).toEqual(err("network"));
  expect(await authenticated.profile.load()).toEqual(err("network"));
});

test("maps an unauthorized GraphQL request with a credential to network", async () => {
  const fetch = replay(new Response(null, { status: 401 }));
  const sources = createGithubSources({ login, token, transport: fetch });

  expect(await sources.profile.load()).toEqual(err("network"));
});

test("keeps the REST mapping when a forbidden response body is unreadable", async () => {
  const fetch = replay(
    Response.json(withoutCalendar),
    new Response("{", { status: 403 }),
  );
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.activity.load()).toEqual(err("missing-token"));
});

test.each([403, 429])(
  "maps a REST secondary limit without rate-limit headers on HTTP %i",
  async (status) => {
    const fetch = replay(
      Response.json(withoutCalendar),
      Response.json(restSecondaryRateLimit, { status }),
    );
    const sources = createGithubSources({ login, transport: fetch });

    expect(await sources.activity.load()).toEqual(err("rate-limit"));
    expect(fetch).toHaveBeenCalledTimes(1);
  },
);

test("accepts REST timestamps with numeric offsets, Z, and null", async () => {
  const fetch = replay(
    Response.json(withoutCalendar),
    Response.json(restActivityOffsets),
  );
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.activity.load()).toEqual(ok(restActivityOffsets));
});

test.each([
  { status: 403, headers: new Headers({ "x-ratelimit-remaining": "0" }) },
  { status: 429, headers: new Headers({ "retry-after": "60" }) },
])("maps a REST rate limit on HTTP $status", async ({ status, headers }) => {
  const fetch = replay(
    Response.json(withoutCalendar),
    new Response(null, { status, headers }),
  );
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.activity.load()).toEqual(err("rate-limit"));
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("maps a login that cannot be encoded to network without a request", async () => {
  const fetch = replay(Response.json(withoutCalendar));
  const sources = createGithubSources({ login: "\ud800", transport: fetch });

  expect(await sources.activity.load()).toEqual(err("network"));
  expect(fetch).not.toHaveBeenCalled();
});

test("maps a rejected fetch to network", async () => {
  const fetch = mock(() =>
    Promise.reject(new Error("Fixture connection failed")),
  );
  const sources = createGithubSources({ login, token, transport: fetch });

  expect(await sources.repositories.load()).toEqual(err("network"));
  expect(await sources.profile.load()).toEqual(err("network"));
  expect(await sources.activity.load()).toEqual(err("network"));
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("maps a REST service failure to network", async () => {
  const fetch = replay(
    Response.json(withoutCalendar),
    Response.json(restUnavailable, { status: 503 }),
  );
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.activity.load()).toEqual(err("network"));
});

test("rejects malformed JSON and mismatched response fields", async () => {
  const fetch = replay(new Response("{"), Response.json(restMalformed));
  const sources = createGithubSources({ login, token, transport: fetch });

  expect(await sources.profile.load()).toEqual(err("network"));
  expect(await sources.activity.load()).toEqual(err("network"));
});
