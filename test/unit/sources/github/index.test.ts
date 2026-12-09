import { expect, mock, test } from "bun:test";
import { err, ok } from "neverthrow";
import { createGithubSources } from "../../../../src/sources/github";
import calendarForbidden from "../../../fixtures/github/graphql-calendar-forbidden.json";
import graphqlRateLimit from "../../../fixtures/github/graphql-rate-limit.json";
import graphqlSuccess from "../../../fixtures/github/graphql-success.json";
import withoutCalendar from "../../../fixtures/github/graphql-without-calendar.json";
import restActivity from "../../../fixtures/github/rest-activity.json";
import restMalformed from "../../../fixtures/github/rest-malformed.json";
import restUnavailable from "../../../fixtures/github/rest-unavailable.json";

const login = "octocat-test";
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
    token: "fixture-pat",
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
    token: "fixture-pat",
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
    const sources = createGithubSources({ login, transport: fetch });

    expect(await sources.profile.load()).toEqual(err("rate-limit"));
    expect(await sources.repositories.load()).toEqual(err("rate-limit"));
    expect(await sources.activity.load()).toEqual(ok(restActivity));
    expect(fetch).toHaveBeenCalledTimes(2);
  },
);

test.each([401, 403])(
  "maps HTTP %i to missing-token only without credentials",
  async (status) => {
    const fetch = replay(new Response(null, { status }));
    const anonymous = createGithubSources({ login, transport: fetch });
    const authenticated = createGithubSources({
      login,
      token: "fixture-pat",
      transport: fetch,
    });

    expect(await anonymous.profile.load()).toEqual(err("missing-token"));
    expect(await anonymous.calendar.load()).toEqual(err("missing-token"));
    expect(await anonymous.activity.load()).toEqual(ok(restActivity));
    const activityHeaders = new Headers(fetch.mock.calls[1]?.[1].headers);
    expect(activityHeaders.has("authorization")).toBe(false);
    expect(await authenticated.profile.load()).toEqual(err("network"));
  },
);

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

test("maps a rejected fetch to network", async () => {
  const fetch = mock(() =>
    Promise.reject(new Error("Fixture connection failed")),
  );
  const sources = createGithubSources({ login, transport: fetch });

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
  const sources = createGithubSources({ login, transport: fetch });

  expect(await sources.profile.load()).toEqual(err("network"));
  expect(await sources.activity.load()).toEqual(err("network"));
});
