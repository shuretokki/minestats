import { expect, test } from "bun:test";
import { okAsync } from "neverthrow";
import { createRecentActivityModule } from "../../../src/modules/recent-activity";
import { createGithubSources } from "../../../src/sources/github";
import restActivityOffsets from "../../fixtures/github/rest-activity-offsets.json";
import restActivity from "../../fixtures/github/rest-activity.json";

const login = "octocat-test";
const repository = `${login}/sample`;
const fixtureTime = "2026-01-04T12:00:00Z";

function event(id: string, type: string | null, createdAt: string | null) {
  return { id, type, repo: { name: repository }, created_at: createdAt };
}

test("renders recent activity from the public GitHub fixture without a token", async () => {
  const { activity } = createGithubSources({
    login,
    transport: () => Promise.resolve(Response.json(restActivity)),
  });

  expect(await createRecentActivityModule(activity).render()).toEqual({
    kind: "content",
    content: [{ id: "1", kind: "Push", repository, at: fixtureTime }],
  });
});

test("orders mixed timestamp offsets by instant and skips undated events", async () => {
  const { activity } = createGithubSources({
    login,
    transport: () => Promise.resolve(Response.json(restActivityOffsets)),
  });

  expect(await createRecentActivityModule(activity).render()).toEqual({
    kind: "content",
    content: [
      {
        id: "3",
        kind: "Push",
        repository,
        at: "2026-01-04T07:00:00.000100-05:00",
      },
      {
        id: "4",
        kind: "Push",
        repository,
        at: "2026-01-04T14:00:00.00009+02:00",
      },
      { id: "1", kind: "Push", repository, at: fixtureTime },
      {
        id: "0",
        kind: "Push",
        repository,
        at: "2026-01-04T14:00:00.000+02:00",
      },
      { id: "2", kind: "Push", repository, at: "2026-01-05T00:30:00+13:00" },
    ],
  });
});

const labels: Array<[type: string, label: string]> = [
  ["PullRequestEvent", "Pull request"],
  ["IssuesEvent", "Issue"],
  ["WatchEvent", "Star"],
  ["ForkEvent", "Fork"],
  ["CreateEvent", "Create"],
  ["ReleaseEvent", "Release"],
];

test.each(labels)("labels %s as %s", async (type, kind) => {
  const source = { load: () => okAsync([event("1", type, fixtureTime)]) };
  expect(await createRecentActivityModule(source).render()).toEqual({
    kind: "content",
    content: [{ id: "1", kind, repository, at: fixtureTime }],
  });
});

test("keeps the five newest dated events and orders tied ids descending", async () => {
  const newestTime = "2026-01-05T12:00:00Z";
  const fractionalTime = "2026-01-04T12:00:00.0001Z";
  const events = [
    event("9", "PushEvent", "2026-01-02T12:00:00Z"),
    event("2", "FutureEvent", fixtureTime),
    event("8", "PushEvent", null),
    event("3", null, "2026-01-04T12:00:00.000Z"),
    event("1", "ReleaseEvent", newestTime),
    event("4", "ForkEvent", "2026-01-03T12:00:00Z"),
    event("0", "IssuesEvent", fractionalTime),
  ];
  const source = { load: () => okAsync(events) };

  expect(await createRecentActivityModule(source).render()).toEqual({
    kind: "content",
    content: [
      { id: "1", kind: "Release", repository, at: newestTime },
      { id: "0", kind: "Issue", repository, at: fractionalTime },
      { id: "3", kind: "unknown", repository, at: "2026-01-04T12:00:00.000Z" },
      { id: "2", kind: "FutureEvent", repository, at: fixtureTime },
      { id: "4", kind: "Fork", repository, at: "2026-01-03T12:00:00Z" },
    ],
  });
});

test("renders a network placeholder when the activity request fails", async () => {
  const { activity } = createGithubSources({
    login,
    transport: () => Promise.resolve(new Response(null, { status: 503 })),
  });

  expect(await createRecentActivityModule(activity).render()).toEqual({
    kind: "placeholder",
    reason: "network",
  });
});
