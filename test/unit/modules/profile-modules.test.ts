import { expect, mock, test } from "bun:test";
import { okAsync } from "neverthrow";
import type { Source } from "../../../src/core/source";
import type { GithubSources } from "../../../src/modules/github-sources";
import { createLanguagesModule } from "../../../src/modules/languages";
import { createProfileModule } from "../../../src/modules/profile";
import { createRepoStatsModule } from "../../../src/modules/repo-stats";
import { createGithubSources } from "../../../src/sources/github";
import graphqlSuccess from "../../fixtures/github/graphql-success.json";

const login = "octocat-test";

type RepositoryData =
  GithubSources["repositories"] extends Source<infer Data> ? Data : never;
type Repository = NonNullable<NonNullable<RepositoryData["nodes"]>[number]>;

test("renders the fixture with only a workflow token", async () => {
  const transport = mock(() => Promise.resolve(Response.json(graphqlSuccess)));
  const { profile, repositories } = createGithubSources({
    login,
    workflowToken: "fixture-workflow-token",
    transport,
  });

  expect(await createProfileModule(profile).render()).toEqual({
    kind: "content",
    content: {
      login,
      name: login,
      avatarUrl: "https://example.com/octocat-test.png",
      url: "https://github.com/octocat-test",
    },
  });
  expect(await createLanguagesModule(repositories).render()).toEqual({
    kind: "content",
    content: [{ name: "TypeScript", color: "#3178c6", percent: 100 }],
  });
  expect(await createRepoStatsModule(repositories).render()).toEqual({
    kind: "content",
    content: {
      repositoryCount: 1,
      totalStars: 3,
      topRepository: {
        name: "sample",
        url: "https://github.com/octocat-test/sample",
        stars: 3,
      },
    },
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

test("preserves the profile name when GitHub supplies it", async () => {
  const profile = { ...graphqlSuccess.data.user, name: "Octocat" };
  const source = { load: () => okAsync(profile) };

  expect(await createProfileModule(source).render()).toEqual({
    kind: "content",
    content: {
      login,
      name: "Octocat",
      avatarUrl: "https://example.com/octocat-test.png",
      url: "https://github.com/octocat-test",
    },
  });
});

test("renders a network placeholder for a failed request", async () => {
  const { profile } = createGithubSources({
    login,
    token: "fixture-pat",
    transport: () => Promise.resolve(new Response(null, { status: 503 })),
  });

  expect(await createProfileModule(profile).render()).toEqual({
    kind: "placeholder",
    reason: "network",
  });
});

function language(name: string, size: number, color: string | null = null) {
  return { size, node: { name, color } };
}

function repository(
  name: string,
  stargazerCount: number,
  languages: Repository["languages"],
) {
  return {
    name,
    url: `https://github.com/${login}/${name}`,
    stargazerCount,
    languages,
  };
}

function repositorySource(
  nodes: RepositoryData["nodes"],
  totalCount = nodes?.length ?? 0,
) {
  return { load: () => okAsync({ totalCount, nodes }) };
}

test("adds bytes across repositories and rounds thirds by name", async () => {
  const source = repositorySource([
    repository("first", 0, {
      edges: [language("Rust", 3), null, language("JavaScript", 1)],
    }),
    null,
    repository("second", 0, {
      edges: [language("Go", 3), language("JavaScript", 2, "#f1e05a")],
    }),
    repository("no-edges", 0, { edges: null }),
    repository("no-languages", 0, null),
  ]);

  expect(await createLanguagesModule(source).render()).toEqual({
    kind: "content",
    content: [
      { name: "Go", color: null, percent: 34 },
      { name: "JavaScript", color: "#f1e05a", percent: 33 },
      { name: "Rust", color: null, percent: 33 },
    ],
  });
});

test("puts other last even when it outweighs each language", async () => {
  const tiny = Array.from({ length: 203 }, (_, index) =>
    language(`Tiny ${index}`, 1),
  );
  const source = repositorySource([
    repository("sample", 0, {
      edges: [language("Go", 97), ...tiny, language("Rust", 101)],
    }),
  ]);

  expect(await createLanguagesModule(source).render()).toEqual({
    kind: "content",
    content: [
      { name: "Rust", color: null, percent: 25 },
      { name: "Go", color: null, percent: 24 },
      { name: "other", color: null, percent: 51 },
    ],
  });
});

test("keeps an exact one-percent share and groups smaller shares", async () => {
  const source = repositorySource([
    repository("sample", 0, {
      edges: [language("Go", 2), language("Rust", 197), language("C", 1)],
    }),
  ]);

  expect(await createLanguagesModule(source).render()).toEqual({
    kind: "content",
    content: [
      { name: "Rust", color: null, percent: 98 },
      { name: "Go", color: null, percent: 1 },
      { name: "other", color: null, percent: 1 },
    ],
  });
});

test("returns an empty language list when there are no bytes", async () => {
  const zeroBytes = repository("zero", 0, { edges: [language("Go", 0)] });
  const sources = [repositorySource(null), repositorySource([zeroBytes])];

  for (const source of sources) {
    expect(await createLanguagesModule(source).render()).toEqual({
      kind: "content",
      content: [],
    });
  }
});

test("uses the reported count and breaks star ties by name", async () => {
  const source = repositorySource(
    [
      repository("alpha", 2, null),
      repository("zulu", 7, null),
      null,
      repository("beta", 7, null),
      repository("gamma", 7, null),
    ],
    12,
  );

  expect(await createRepoStatsModule(source).render()).toEqual({
    kind: "content",
    content: {
      repositoryCount: 12,
      totalStars: 23,
      topRepository: {
        name: "beta",
        url: `https://github.com/${login}/beta`,
        stars: 7,
      },
    },
  });
});

test("returns no top repository when nodes are unavailable", async () => {
  const source = repositorySource(null, 12);

  expect(await createRepoStatsModule(source).render()).toEqual({
    kind: "content",
    content: { repositoryCount: 12, totalStars: 0, topRepository: null },
  });
});
