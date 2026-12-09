import { okAsync } from "neverthrow";
import { createLanguagesModule } from "../../../src/modules/languages";
import { createProfileModule } from "../../../src/modules/profile";
import { createRepoStatsModule } from "../../../src/modules/repo-stats";
import graphqlSuccess from "../../fixtures/github/graphql-success.json";

const user = graphqlSuccess.data.user;
const profile = { load: () => okAsync({ ...user, name: "Octocat" }) };

const repositories = {
  load: () =>
    okAsync({
      totalCount: 3,
      nodes: [
        {
          name: "sample",
          url: `${user.url}/sample`,
          stargazerCount: 7,
          languages: {
            edges: [
              { size: 480, node: { name: "TypeScript", color: "#3178c6" } },
              { size: 300, node: { name: "Rust", color: "#dea584" } },
              { size: 212, node: { name: "Go", color: null } },
              { size: 8, node: { name: "Shell", color: null } },
            ],
          },
        },
        {
          name: "notes",
          url: `${user.url}/notes`,
          stargazerCount: 3,
          languages: null,
        },
        {
          name: "examples",
          url: `${user.url}/examples`,
          stargazerCount: 2,
          languages: null,
        },
      ],
    }),
};

export async function sampleCards() {
  const [identity, languages, stats] = await Promise.all([
    createProfileModule(profile).render(),
    createLanguagesModule(repositories).render(),
    createRepoStatsModule(repositories).render(),
  ]);
  if (
    identity.kind !== "content" ||
    languages.kind !== "content" ||
    stats.kind !== "content"
  ) {
    throw new Error("Expected content from all three offline fixtures");
  }

  return [
    {
      date: "2026-07-12T12:00:00Z",
      card: { kind: "profile", content: identity.content },
    },
    {
      date: "2026-09-12T19:00:00Z",
      card: { kind: "languages", content: languages.content },
    },
    {
      date: "2026-12-12T21:00:00Z",
      card: { kind: "repo-stats", content: stats.content },
    },
  ] as const;
}
