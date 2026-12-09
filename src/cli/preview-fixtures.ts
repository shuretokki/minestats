import { okAsync } from "neverthrow";
import type { GithubSources } from "../modules/github-sources";
import type { CardKind } from "./render-options";

const login = "octocat-test";
const url = `https://github.com/${login}`;

export const previewSources = {
  profile: {
    load: () =>
      okAsync({
        login,
        name: "Octocat",
        avatarUrl: `https://example.com/${login}.png`,
        url,
      }),
  },
  repositories: {
    load: () =>
      okAsync({
        totalCount: 3,
        nodes: [
          {
            name: "sample",
            url: `${url}/sample`,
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
            url: `${url}/notes`,
            stargazerCount: 3,
            languages: null,
          },
          {
            name: "examples",
            url: `${url}/examples`,
            stargazerCount: 2,
            languages: null,
          },
        ],
      }),
  },
} satisfies Pick<GithubSources, "profile" | "repositories">;

export const previewDates = {
  profile: "2026-07-12T12:00:00Z",
  languages: "2026-09-12T19:00:00Z",
  "repo-stats": "2026-12-12T21:00:00Z",
} satisfies Record<CardKind, string>;
