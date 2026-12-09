import { createModule } from "../core/module";
import type { GithubSources } from "./github-sources";

export function createRepoStatsModule(source: GithubSources["repositories"]) {
  return createModule("repo-stats", source, ({ totalCount, nodes }) => {
    let totalStars = 0;
    let topRepository: { name: string; url: string; stars: number } | null =
      null;

    for (const repository of nodes ?? []) {
      if (repository === null) {
        continue;
      }

      const { name, url, stargazerCount: stars } = repository;
      totalStars += stars;
      if (
        topRepository === null ||
        stars > topRepository.stars ||
        (stars === topRepository.stars &&
          name.localeCompare(topRepository.name, "en") < 0)
      ) {
        topRepository = { name, url, stars };
      }
    }

    return { repositoryCount: totalCount, totalStars, topRepository };
  });
}
